import type { Request, Response } from "express";
import { db } from "../db/index.ts";
import { orders, orderItems, customers, products } from "../db/schema.ts";
import { eq, and, desc, asc, like, sql } from "drizzle-orm";
import { z } from "zod";


export const getOrders = async (req: Request, res: Response) => {
    try {

        // ==========================================
        // 1. Pagination & Filters
        // ==========================================
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const status = req.query.status as string | undefined;
        const customerId = req.query.customerId as string | undefined;
        const search = req.query.search as string | undefined;
        const sort = (req.query.sort as string) || "desc";

        const offset = (page - 1) * limit;

        // ==========================================
        // 2. Build Query With Join
        // ==========================================
        const query = db
            .select({
                id: orders.id,
                status: orders.status,
                totalAmount: orders.totalAmount,
                createdAt: orders.createdAt,

                customer: {
                    id: customers.id,
                    name: customers.name,
                    email: customers.email,
                }
            })
            .from(orders)
            .leftJoin(customers, eq(orders.customerId, customers.id));

        const conditions = [];

        // ==========================================
        // 3. Filters
        // ==========================================
        if (status) {
            conditions.push(eq(orders.status, status));
        }

        if (customerId) {
            conditions.push(eq(orders.customerId, customerId));
        }

        if (search) {
            conditions.push(
                like(customers.name, `%${search}%`)
            );
        }

        if (conditions.length > 0) {
            query.where(and(...conditions));
        }

        // ==========================================
        // 4. Sorting
        // ==========================================
        query.orderBy(
            sort === "asc"
                ? asc(orders.createdAt)
                : desc(orders.createdAt)
        );

        // ==========================================
        // 5. Pagination
        // ==========================================
        query.limit(limit).offset(offset);

        const data = await query;

        // ==========================================
        // 6. Total Count (For Pagination Metadata)
        // ==========================================
        const totalResult = await db
            .select({ count: sql<number>`count(*)` })
            .from(orders);

        const total = Number(totalResult[0]?.count || 0);

        // ==========================================
        // 7. Return Response
        // ==========================================
        return res.status(200).json({
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });

    } catch (error) {
        console.error("GetOrders Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};


const paramsSchema = z.object({
    id: z.string().uuid(),
});


export const getOrderById = async (req: Request, res: Response) => {
    try {

        // ==========================================
        // 1. Validate Order ID
        // ==========================================
        const parsed = paramsSchema.safeParse(req.params);

        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid order ID",
            });
        }

        const { id } = parsed.data;

        // ==========================================
        // 2. Fetch Order + Customer
        // ==========================================
        const [order] = await db
            .select({
                id: orders.id,
                status: orders.status,
                totalAmount: orders.totalAmount,
                createdAt: orders.createdAt,

                customer: {
                    id: customers.id,
                    name: customers.name,
                    email: customers.email,
                },
            })
            .from(orders)
            .leftJoin(customers, eq(orders.customerId, customers.id))
            .where(eq(orders.id, id))
            .limit(1);

        if (!order) {
            return res.status(404).json({
                message: "Order not found",
            });
        }

        // ==========================================
        // 3. Fetch Order Items + Product Snapshot
        // ==========================================
        const items = await db
            .select({
                id: orderItems.id,
                quantity: orderItems.quantity,
                price: orderItems.price,

                product: {
                    id: products.id,
                    name: products.name,
                },
            })
            .from(orderItems)
            .leftJoin(products, eq(orderItems.productId, products.id))
            .where(eq(orderItems.orderId, id));

        // ==========================================
        // 4. Return Structured Response
        // ==========================================
        return res.status(200).json({
            order,
            items,
        });

    } catch (error) {
        console.error("GetOrderById Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};

export const createOrder = async (req: Request, res: Response) => {
    try {

        const { customerId, items } = req.body;

        if (!customerId || !items || items.length === 0) {
            return res.status(400).json({
                message: "Customer and items are required",
            });
        }

        // ==========================================
        // 🔥 TRANSACTION (Critical for Stock Safety)
        // ==========================================
        const order = await db.transaction(async (tx) => {

            // 1️⃣ Validate Customer
            const [customer] = await tx
                .select()
                .from(customers)
                .where(eq(customers.id, customerId))
                .limit(1);

            if (!customer) {
                throw new Error("Customer not found");
            }

            let totalAmount = 0;

            // 2️⃣ Validate Products + Check Stock
            for (const item of items) {

                const [product] = await tx
                    .select()
                    .from(products)
                    .where(eq(products.id, item.productId))
                    .limit(1);

                if (!product) {
                    throw new Error(`Product ${item.productId} not found`);
                }

                if (product.stockQuantity < item.quantity) {
                    throw new Error(
                        `Insufficient stock for product ${product.name}`
                    );
                }

                // 3️⃣ Deduct Stock Immediately
                await tx
                    .update(products)
                    .set({
                        stockQuantity: product.stockQuantity - item.quantity,
                    })
                    .where(eq(products.id, item.productId));

                // 4️⃣ Calculate Order Total (Snapshot Price)
                totalAmount += Number(product.price) * item.quantity;
            }

            // 5️⃣ Create Order
            const [newOrder] = await tx
                .insert(orders)
                .values({
                    customerId,
                    status: "pending",
                    totalAmount,
                })
                .returning();

            // 6️⃣ Insert Order Items (Store Price Snapshot)
            for (const item of items) {

                const [product] = await tx
                    .select()
                    .from(products)
                    .where(eq(products.id, item.productId))
                    .limit(1);

                await tx.insert(orderItems).values({
                    orderId: newOrder.id,
                    productId: item.productId,
                    quantity: item.quantity,
                    price: product.price, // snapshot price
                });
            }

            return newOrder;
        });

        return res.status(201).json({
            message: "Order created successfully",
            order,
        });

    } catch (error: any) {

        console.error("CreateOrder Error:", error.message);

        return res.status(400).json({
            message: error.message,
        });
    }
};

export const updateOrder = async (req: Request, res: Response) => {
    try {

        const { id } = req.params;
        const { status } = req.body;

        if (!id) {
            return res.status(400).json({
                message: "Order ID is required",
            });
        }

        if (!status) {
            return res.status(400).json({
                message: "Status is required",
            });
        }

        // ==========================================
        // ✅ Update Inside Transaction (Safe)
        // ==========================================
        const [updatedOrder] = await db.transaction(async (tx) => {

            const [order] = await tx
                .select()
                .from(orders)
                .where(eq(orders.id, id))
                .limit(1);

            if (!order) {
                throw new Error("Order not found");
            }

            // Optional: Prevent illegal status transitions
            const allowedStatuses = [
                "pending",
                "paid",
                "shipped",
                "delivered",
                "cancelled",
            ];

            if (!allowedStatuses.includes(status)) {
                throw new Error("Invalid status");
            }

            // Update Order Status
            const [updated] = await tx
                .update(orders)
                .set({
                    status,
                    updatedAt: new Date(),
                })
                .where(eq(orders.id, id))
                .returning();

            return updated;
        });

        return res.status(200).json({
            message: "Order updated successfully",
            order: updatedOrder,
        });

    } catch (error: any) {

        console.error("UpdateOrder Error:", error.message);

        return res.status(400).json({
            message: error.message,
        });
    }
};

export const deleteOrder = async (req: Request, res: Response) => {
    try {

        const { id } = req.params;

        if (!id) {
            return res.status(400).json({
                message: "Order ID is required",
            });
        }

        const result = await db.transaction(async (tx) => {

            // ==========================================
            // 1️⃣ Check Order Exists
            // ==========================================
            const [order] = await tx
                .select()
                .from(orders)
                .where(eq(orders.id, id))
                .limit(1);

            if (!order) {
                throw new Error("Order not found");
            }

            // Prevent restoring stock twice
            if (order.status === "cancelled") {
                throw new Error("Order already cancelled");
            }

            // ==========================================
            // 2️⃣ Get Order Items
            // ==========================================
            const items = await tx
                .select()
                .from(orderItems)
                .where(eq(orderItems.orderId, id));

            // ==========================================
            // 3️⃣ Restore Stock
            // ==========================================
            for (const item of items) {

                const [product] = await tx
                    .select()
                    .from(products)
                    .where(eq(products.id, item.productId))
                    .limit(1);

                if (product) {

                    await tx
                        .update(products)
                        .set({
                            stockQuantity:
                                product.stockQuantity + item.quantity,
                        })
                        .where(eq(products.id, item.productId));
                }
            }

            // ==========================================
            // 4️⃣ Soft Delete (Cancel Order)
            // ==========================================
            const [updatedOrder] = await tx
                .update(orders)
                .set({
                    status: "cancelled",
                    updatedAt: new Date(),
                })
                .where(eq(orders.id, id))
                .returning();

            return updatedOrder;
        });

        return res.status(200).json({
            message: "Order cancelled and stock restored",
            order: result,
        });

    } catch (error: any) {

        console.error("DeleteOrder Error:", error.message);

        return res.status(400).json({
            message: error.message,
        });
    }
};