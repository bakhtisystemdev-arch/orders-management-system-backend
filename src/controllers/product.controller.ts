import type { Request, Response } from "express";
import { db } from "../db/index.ts"
import { products } from "../db/schema.ts";
import {ilike, desc, asc, and, sql, eq} from "drizzle-orm";
import { z } from "zod";

export const getProducts = async (req: Request, res: Response) => {
    try {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const search = (req.query.search as string) || "";
        const sort = (req.query.sort as string) || "desc";
        const minPrice = req.query.minPrice as string;
        const maxPrice = req.query.maxPrice as string;

        const offset = (page - 1) * limit;

        const query = db.select({
            id: products.id,
            name: products.name,
            description: products.description,
            price: products.price,
            stockQuantity: products.stockQuantity,
            createdAt: products.createdAt,
            updatedAt: products.updatedAt,
        }).from (products);

        const conditions = [];
        if (search) {
            conditions.push(ilike(products.name, `%${search}%`));
        }
        if (minPrice) {
            conditions.push(sql`${products.price} >= ${Number(minPrice)}`);
        }
        if (maxPrice) {
            conditions.push(sql`${products.price} <= ${Number(maxPrice)}`);
        }
        if (conditions.length > 0) {
            query.where(and(...conditions));
        }
        query.orderBy(
            sort === "asc" ? asc(products.createdAt) : desc(products.createdAt),
        );
        query.limit(limit);


        const data = await query;

        const totalresult = await db.select({
            count: sql<number>`count(*)`
        }).from(products);

        const total = Number(totalresult[0]?.count || 0);

        return res.status(200).json({
            data,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.ceil(total / limit),
            },
        });
    }catch (error){
        console.error("GetProducts Error: ", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}


const paramsSchema = z.object({
    id: z.string().uuid(),
});


export const getProductById = async (req: Request, res: Response) => {
    try {
        const parsed = paramsSchema.safeParse(req.params);
        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid product ID",
            });
        }

        const { id } = parsed.data;
        const [product] = await db.select({
            id: products.id,
            name: products.name,
            description: products.description,
            price: products.price,
            stockQuantity: products.stockQuantity,
            createdAt: products.createdAt,
            updatedAt: products.updatedAt,
        }).from (products).where(eq(products.id, id)).limit(1);


        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }
        return res.status(200).json({
            product,
        });
    }catch (error){
        console.error("GetProducts Error: ", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}


const productSchema = z.object({
    name: z.string().min(1),
    description: z.string().optional(),
    price: z.number().positive(),
    stockQuantity: z.number().int().min(0).optional(),
});


export const createProduct = async (req: Request, res: Response) => {
    try {
        const parsed = productSchema.safeParse(req.body);
        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid input",
                error: parsed.error.format(),
            });
        }

        const {name, description, price, stockQuantity } = parsed.data;


        const [existingProduct] = await db.select().from(products).where(eq(products.name, name)).limit(1);
        if (existingProduct) {
            return res.status(400).json({
                message: "Product with this name is already exist",
            });
        }

        const [newProduct] = await db.insert(products).values({
            name: name.trim(),
            description: description?.trim(),
            price,
            stockQuantity: stockQuantity ?? 0,
        }).returning({
            id: products.id,
            name: products.name,
            description: products.description,
            price: products.price,
            stockQuantity: stockQuantity ?? 0,
            createdAt: products.createdAt,
        });
        res.status(201).json({
            message: "Product created successfully",
            product: newProduct,
        })
    }catch (error){
        console.error("createProduct Error: ", error);
        return res.status(500).json({
            message: "Internal Server Error",
        })
    }
}


const updateSchema = z.object({
    name: z.string().min(1).optional(),
    description: z.string().optional(),
    price: z.number().positive().optional(),
    stockQuantity: z.number().int().min(0).optional(),
});


export const updateProduct = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        // ==========================================
        // 1. Validate Product ID
        // ==========================================
        if (!id) {
            return res.status(400).json({
                message: "Product ID is required",
            });
        }

        // Validate body
        const parsed = updateSchema.safeParse(req.body);

        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid input",
                errors: parsed.error.format(),
            });
        }

        const data = parsed.data;

        // ==========================================
        // 2. Check If Product Exists
        // ==========================================
        const [existingProduct] = await db
            .select()
            .from(products)
            .where(eq(products.id, id))
            .limit(1);

        if (!existingProduct) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        // ==========================================
        // 3. Prevent Duplicate Product Name
        // ==========================================
        if (data.name) {
            const [duplicate] = await db
                .select()
                .from(products)
                .where(
                    and(
                        eq(products.name, data.name),
                        // Avoid matching itself
                        eq(products.id, id)
                    )
                )
                .limit(1);

            if (duplicate) {
                return res.status(409).json({
                    message: "Product name already exists",
                });
            }
        }

        // ==========================================
        // 4. Update Product
        // ==========================================
        const [updatedProduct] = await db
            .update(products)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(eq(products.id, id))
            .returning({
                id: products.id,
                name: products.name,
                description: products.description,
                price: products.price,
                stockQuantity: products.stockQuantity,
                createdAt: products.createdAt,
                updatedAt: products.updatedAt,
            });

        // ==========================================
        // 5. Response
        // ==========================================
        return res.status(200).json({
            message: "Product updated successfully",
            product: updatedProduct,
        });

    } catch (error) {
        console.error("UpdateProduct Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};


export const deleteProduct = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({
                message: "Product ID is required",
            });
        }

        // ==========================================
        // 1. Check If Product Exists
        // ==========================================
        const [product] = await db
            .select()
            .from(products)
            .where(eq(products.id, id))
            .limit(1);

        if (!product) {
            return res.status(404).json({
                message: "Product not found",
            });
        }

        // ==========================================
        // 2. Soft Delete
        // ==========================================
        await db
            .update(products)
            .set({
                isDeleted: true,
                deletedAt: new Date(),
            })
            .where(eq(products.id, id));

        // ==========================================
        // 3. Response
        // ==========================================
        return res.status(200).json({
            message: "Product deleted successfully",
        });

    } catch (error) {
        console.error("DeleteProduct Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};