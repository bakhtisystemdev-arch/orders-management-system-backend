import {
    pgTable,
    uuid,
    text,
    varchar,
    timestamp,
    decimal,
    integer,
    boolean,
    index,
} from "drizzle-orm/pg-core";

/*
=====================================================
 AUTH TABLES
=====================================================
*/

export const admins = pgTable("admins", {
    id: uuid("id").defaultRandom().primaryKey(),

    name: varchar("name", { length: 100 }).notNull(),

    email: varchar("email", { length: 150 })
        .notNull()
        .unique(),

    // 🔐 Store hashed password only
    password: varchar("password", { length: 255 }).notNull(),



    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
        .$onUpdate(() => new Date()),
});

/*
=====================================================
 REFRESH TOKENS (PRODUCTION WAY 🚀)
=====================================================
*/

export const refreshTokens = pgTable(
    "refresh_tokens",
    {
        id: uuid("id").defaultRandom().primaryKey(),

        userId: uuid("user_id")
            .notNull()
            .references(() => admins.id, { onDelete: "cascade" }),

        token: text("token").notNull().unique(),

        expiresAt: timestamp("expires_at", {
            withTimezone: true,
        }).notNull(),

        revoked: boolean("revoked").default(false),

        createdAt: timestamp("created_at", {
            withTimezone: true,
        }).defaultNow(),
    },
    (table) => ({
        userIndex: index("refresh_user_idx").on(table.userId),
        tokenIndex: index("refresh_token_idx").on(table.token),
    })
);

/*
=====================================================
 CUSTOMERS
=====================================================
*/

export const customers = pgTable(
    "customers",
    {
        id: uuid("id").primaryKey().defaultRandom(),

        name: varchar("name", { length: 100 }).notNull(),

        phone: varchar("phone", { length: 20 }).notNull(),

        email: varchar("email", { length: 150 }).unique().notNull(),

        address: text("address").notNull(),

        isDeleted: boolean("is_deleted").default(false),

        deletedAt: timestamp("deleted_at", { withTimezone: true }),

        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),

        updatedAt: timestamp("updated_at", { withTimezone: true })
            .$onUpdate(() => new Date()),
    },
    (table) => {
        return {
            phoneIndex: index("customers_phone_idx").on(table.phone),
        };
    }
);

/*
=====================================================
 PRODUCTS
=====================================================
*/

export const products = pgTable(
    "products",
    {
        id: uuid("id").primaryKey().defaultRandom(),

        name: varchar("name", { length: 150 }).notNull(),

        description: text("description"),

        price: decimal("price", { precision: 10, scale: 2 }).notNull(),
        isDeleted: boolean("is_deleted").default(false),
        deletedAt: timestamp("deleted_at", { withTimezone: true }),
        stockQuantity: integer("stock_quantity").default(0),

        createdAt: timestamp("created_at", { withTimezone: true })
            .defaultNow()
            .notNull(),

        updatedAt: timestamp("updated_at", { withTimezone: true })
            .$onUpdate(() => new Date()),
    },
    (table) => {
        return {
            productsNameIdx: index("products_name_idx").on(table.name),
            productsPriceIdx: index("products_price_idx").on(table.price),
            productsCreatedIdx: index("products_created_idx").on(table.createdAt),
        };
    }
);
/*
=====================================================
 ORDERS
=====================================================
*/

export const orders = pgTable("orders", {
    id: uuid("id").primaryKey().defaultRandom(),

    customerId: uuid("customer_id")
        .notNull()
        .references(() => customers.id, { onDelete: "cascade" }),

    status: varchar("status", { length: 30 })
        .notNull()
        .default("pending"),

    totalAmount: decimal("total_amount", {
        precision: 12,
        scale: 2,
    }).notNull(),

    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),

    updatedAt: timestamp("updated_at", { withTimezone: true })
        .$onUpdate(() => new Date()),
});



export const orderItems = pgTable("order_items", {
    id: uuid("id").primaryKey().defaultRandom(),

    orderId: uuid("order_id")
        .notNull()
        .references(() => orders.id, { onDelete: "cascade" }),

    productId: uuid("product_id")
        .notNull()
        .references(() => products.id),

    quantity: integer("quantity").notNull(),

    price: decimal("price", { precision: 10, scale: 2 }).notNull(), // snapshot price

    createdAt: timestamp("created_at", { withTimezone: true })
        .defaultNow()
        .notNull(),
});