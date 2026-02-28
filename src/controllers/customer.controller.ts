import type {Request, Response} from 'express';
import { db } from "../db/index.ts";
import { customers} from "../db/schema.ts";
import {ilike, desc, asc, eq, and} from "drizzle-orm";
import  { z } from "zod";

export const getCustomers = async (req: Request, res: Response) => {
    try {
        const page = Number(req.query.page) || 1;
        const limit = Number(req.query.limit) || 10;
        const search = (req.query.search) || "";
        const sort = (req.query.sort as string) || "desc";

        const offset = (page - 1) * limit;

        const query = db.select({
            id: customers.id,
            name: customers.name,
            email: customers.email,
            phone: customers.phone,
            address: customers.address,
            createdAt: customers.createdAt,
            updatedAt: customers.updatedAt,
        }).from(customers);
        if (search) {
            query.where(
                ilike(customers.name, `%${search}%`),
            );
        }

        query.orderBy(
            sort === "asc" ? asc(customers.createdAt) : desc(customers.createdAt),
        );
        query.limit(limit).offset(offset);

        const data = await query;

        const total = await db.select({
            count: customers.id
        }).from(customers);

        return res.status(200).json({
            data,
            pagination: {
                page,
                limit,
                total: total[0].count,
                totalPages: Math.ceil(total[0].count / limit),
            }
        })
    }catch (error){
        console.error("Get All Customers Error:", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
}

export const createCustomer = async (req: Request, res: Response) => {
    try {
        const { name, email, phone, address } = req.body;
        if (!name || !email || !phone || !address) {
            return res.status(400).json({
                message: "All fields are required",
            });
        }
        const [existingCustomer] = await db.select().from(customers).where(eq(customers.email, email)).limit(1);
        if (existingCustomer) {
            return res.status(400).json({
                message: "Customer with email already exists",
            });
        }

        const [newCustomer] = await db.insert(customers).values({
            name: name.trim(),
            email: email.toLowerCase().trim(),
            phone: phone.trim(),
            address: address.trim(),
        }).returning({
            id: customers.id,
            name: customers.name,
            phone: customers.phone,
            email: customers.email,
            address: customers.address,
            createdAt: customers.createdAt,
        });

        return res.status(201).json({
            message: "Customer created successfully",
            customer: newCustomer,
        });
    }catch (error) {
        console.error("Create Customer Error: ", error);
        return res.status(500).json({
            message: "Internal Server Error",
        });
    }
};


const paramsSchema = z.object({
    id: z.string().uuid(),
});


export const getCustomerById = async (req: Request, res: Response) => {
    try {
        // ==========================================
        // 1. Validate Param
        // ==========================================
        const parsed = paramsSchema.safeParse(req.params);

        if (!parsed.success) {
            return res.status(400).json({
                message: "Invalid customer ID",
            });
        }

        const { id } = parsed.data;

        // ==========================================
        // 2. Fetch Customer From DB
        // ==========================================
        const [customer] = await db
            .select({
                id: customers.id,
                name: customers.name,
                phone: customers.phone,
                email: customers.email,
                address: customers.address,
                createdAt: customers.createdAt,
                updatedAt: customers.updatedAt,
            })
            .from(customers)
            .where(eq(customers.id, id))
            .limit(1);

        // ==========================================
        // 3. Handle Not Found
        // ==========================================
        if (!customer) {
            return res.status(404).json({
                message: "Customer not found",
            });
        }

        // ==========================================
        // 4. Return Response
        // ==========================================
        return res.status(200).json({
            customer,
        });

    } catch (error) {
        console.error("GetCustomerById Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};


const updateSchema = z.object({
    name: z.string().min(1).optional(),
    phone: z.string().min(1).optional(),
    email: z.string().email().optional(),
    address: z.string().min(1).optional(),
});


export const updateCustomer = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        // ==========================================
        // 1. Validate UUID
        // ==========================================
        if (!id) {
            return res.status(400).json({
                message: "Customer ID is required",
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
        // 2. Check If Customer Exists
        // ==========================================
        const [existingCustomer] = await db
            .select()
            .from(customers)
            .where(eq(customers.id, id))
            .limit(1);

        if (!existingCustomer) {
            return res.status(404).json({
                message: "Customer not found",
            });
        }

        // ==========================================
        // 3. Check Email Conflict (If Email Updated)
        // ==========================================
        if (data.email) {
            const [emailConflict] = await db
                .select()
                .from(customers)
                .where(
                    and(
                        eq(customers.email, data.email),
                        // Prevent matching itself
                        eq(customers.id, id)
                    )
                )
                .limit(1);

            if (emailConflict) {
                return res.status(409).json({
                    message: "Email already used by another customer",
                });
            }
        }

        // ==========================================
        // 4. Update Customer
        // ==========================================
        const [updatedCustomer] = await db
            .update(customers)
            .set({
                ...data,
                updatedAt: new Date(),
            })
            .where(eq(customers.id, id))
            .returning({
                id: customers.id,
                name: customers.name,
                phone: customers.phone,
                email: customers.email,
                address: customers.address,
                createdAt: customers.createdAt,
                updatedAt: customers.updatedAt,
            });

        // ==========================================
        // 5. Return Response
        // ==========================================
        return res.status(200).json({
            message: "Customer updated successfully",
            customer: updatedCustomer,
        });

    } catch (error) {
        console.error("Update Customer Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};


export const deleteCustomer = async (req: Request, res: Response) => {
    try {
        const { id } = req.params;

        if (!id) {
            return res.status(400).json({
                message: "Customer ID is required",
            });
        }

        // ==========================================
        // 1. Check If Customer Exists
        // ==========================================
        const [customer] = await db
            .select()
            .from(customers)
            .where(eq(customers.id, id))
            .limit(1);

        if (!customer) {
            return res.status(404).json({
                message: "Customer not found",
            });
        }

        // ==========================================
        // 2. Soft Delete (Production Safe)
        // ==========================================
        await db
            .update(customers)
            .set({
                isDeleted: true,
                deletedAt: new Date(),
            })
            .where(eq(customers.id, id));

        // ==========================================
        // 3. Response
        // ==========================================
        return res.status(200).json({
            message: "Customer deleted successfully",
        });

    } catch (error) {
        console.error("Delete Customer Error:", error);

        return res.status(500).json({
            message: "Internal server error",
        });
    }
};