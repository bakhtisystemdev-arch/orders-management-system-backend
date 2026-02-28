# 🏗 Order Management System – Backend

---

# 🇬🇧 English Documentation

## 🎯 Purpose

Backend API for the Order Management System (Phase 1 – MVP).

It allows:

- Admin authentication
- Customers management
- Products read access
- Orders creation
- Automatic stock reduction
- Order status tracking

---

## 🛠 Tech Stack

- Node.js
- Express.js
- TypeScript
- PostgreSQL
- Drizzle ORM
- JWT Authentication
- Zod Validation

---

## 📦 Features

### 🔐 Authentication
- Admin login
- JWT protected routes
- Secure cookie handling

---

### 👥 Customers
- Create customer
- Update customer
- Delete customer
- Get customers

---

### 🏬 Products
- Read products
- View product details

Stock is updated automatically when orders are created.

---

### 📦 Orders
- Create order
- Get all orders
- Get order by ID
- Delete order
- Update order status

When an order is created:

1. Validate customer
2. Validate products
3. Check stock
4. Calculate total
5. Insert order & items
6. Reduce stock (Transaction Safe)

---

## 🔒 Security

- JWT Authentication
- HTTP-only cookies
- Input validation using Zod
- Database transactions for orders
- Secure environment variables

---

# 🇫🇷 Documentation Française

## 🎯 Objectif

API Backend du système de gestion des commandes (Phase 1 – MVP).

Permet de :

- Authentification administrateur
- Gestion des clients
- Lecture des produits
- Création des commandes
- Réduction automatique du stock
- Suivi du statut des commandes

---

## 🛠 Technologies

- Node.js
- Express.js
- TypeScript
- PostgreSQL
- Drizzle ORM
- JWT
- Zod

---

## 📦 Fonctionnalités

### 🔐 Authentification
- Login administrateur
- Routes sécurisées avec JWT
- Cookies sécurisés

---

### 👥 Clients
- Créer un client
- Modifier un client
- Supprimer un client
- Lister les clients

---

### 🏬 Produits
- Lecture des produits
- Consultation des détails

Le stock est mis à jour automatiquement lors de la création d’une commande.

---

### 📦 Commandes
- Créer une commande
- Lister les commandes
- Voir une commande
- Supprimer une commande
- Mettre à jour le statut

Lors de la création d’une commande :

1. Vérification du client
2. Vérification des produits
3. Validation du stock
4. Calcul du total
5. Création de la commande
6. Réduction du stock (Transaction sécurisée)

---

## 🔒 Sécurité

- Authentification JWT
- Cookies HTTP-only
- Validation des données
- Transactions base de données
- Variables d’environnement sécurisées

---

# 🇸🇦 🇩🇿 Documentation العربية

## 🎯 الهدف

API Backend لنظام إدارة الطلبات (المرحلة الأولى – MVP).

يتيح النظام:

- تسجيل دخول المدير
- إدارة العملاء
- قراءة المنتجات
- إنشاء الطلبات
- تقليل المخزون تلقائياً
- تتبع حالة الطلبات

---

## 🛠 التقنيات المستخدمة

- Node.js
- Express.js
- TypeScript
- PostgreSQL
- Drizzle ORM
- JWT
- Zod

---

## 📦 المميزات

### 🔐 المصادقة
- تسجيل دخول المدير
- حماية المسارات باستخدام JWT
- استخدام Cookies آمنة

---

### 👥 العملاء
- إضافة عميل
- تعديل عميل
- حذف عميل
- عرض العملاء

---

### 🏬 المنتجات
- عرض المنتجات
- عرض تفاصيل المنتج

المخزون يتم تحديثه تلقائياً عند إنشاء طلب.

---

### 📦 الطلبات
- إنشاء طلب
- عرض جميع الطلبات
- عرض طلب واحد
- حذف طلب
- تحديث حالة الطلب

عند إنشاء طلب:

1. التحقق من العميل
2. التحقق من المنتجات
3. التأكد من توفر المخزون
4. حساب المجموع
5. حفظ الطلب
6. تقليل المخزون (داخل Transaction آمنة)

---

## 🔒 الأمان

- JWT Authentication
- Cookies آمنة
- التحقق من البيانات
- معاملات قاعدة البيانات
- استخدام متغيرات البيئة بأمان

---
