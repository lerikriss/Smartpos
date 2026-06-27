require('dotenv').config({ path: '../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Business = require('../models/Business');
const Product = require('../models/Product');
const { Table, InventoryStore, InventoryKitchen, Recipe } = require('../models/index');

const MONGO_URI = process.env.MONGO_URI || 'mongodb://localhost:27017/smartpos';

async function seed() {
  try {
    await mongoose.connect(MONGO_URI);
    console.log('Connected to MongoDB for seeding...');

    // Clear existing data
    await Promise.all([
      User.deleteMany({}), Business.deleteMany({}), Product.deleteMany({}),
      Table.deleteMany({}), InventoryStore.deleteMany({}),
      InventoryKitchen.deleteMany({}), Recipe.deleteMany({})
    ]);
    console.log('Cleared existing data');

    // Create owner
    const owner = await User.create({
      name: 'Samuel Okafor',
      email: 'owner@smartpos.com',
      password: 'password123',
      role: 'owner'
    });

    // Create restaurant business
    const restaurant = await Business.create({
      name: "Sam's Kitchen",
      type: 'restaurant',
      owner: owner._id,
      phone: '+2348012345678',
      email: 'info@samskitchen.com',
      currency: 'NGN',
      address: { street: '14 Victoria Island', city: 'Lagos', country: 'Nigeria' },
      features: { tables: true, kitchen: true, waiterCall: true, recipes: true, inventory: true, barcodeScanner: true, qrPayment: true },
      settings: { primaryColor: '#FF6B35', lowStockThreshold: 5, autoDeductInventory: true }
    });

    // Create retail business
    const retail = await Business.create({
      name: 'QuickMart Retail',
      type: 'retail',
      owner: owner._id,
      phone: '+2348098765432',
      currency: 'NGN',
      features: { barcodeScanner: true, inventory: true, qrPayment: true }
    });

    // Create staff users
    const [manager, cashier, kitchenStaff, waiter] = await User.create([
      { name: 'Ada Nwosu', email: 'manager@smartpos.com', password: 'password123', role: 'manager', business: restaurant._id },
      { name: 'Chidi Eze', email: 'cashier@smartpos.com', password: 'password123', role: 'cashier', business: restaurant._id },
      { name: 'Emeka Cook', email: 'kitchen@smartpos.com', password: 'password123', role: 'kitchen_staff', business: restaurant._id },
      { name: 'Ngozi Wait', email: 'waiter@smartpos.com', password: 'password123', role: 'waiter', business: restaurant._id }
    ]);

    // Add staff to restaurant
    restaurant.staff = [
      { user: manager._id, role: 'manager' },
      { user: cashier._id, role: 'cashier' },
      { user: kitchenStaff._id, role: 'kitchen_staff' },
      { user: waiter._id, role: 'waiter' }
    ];
    await restaurant.save();

    // Create products for restaurant
    const products = await Product.create([
      { business: restaurant._id, name: 'Jollof Rice & Chicken', category: 'Main Course', price: 2500, costPrice: 800, description: 'Nigerian smoky jollof rice with grilled chicken', animation: { type: 'steam', enabled: true }, preparationTime: 15, unit: 'plate', stock: 50, sku: 'JRC-001', image: 'https://via.placeholder.com/300x200?text=Jollof+Rice' },
      { business: restaurant._id, name: 'Fried Rice & Fish', category: 'Main Course', price: 2800, costPrice: 900, description: 'Special fried rice with crispy fish', animation: { type: 'steam', enabled: true }, preparationTime: 12, unit: 'plate', stock: 40, sku: 'FRF-002', image: 'https://via.placeholder.com/300x200?text=Fried+Rice' },
      { business: restaurant._id, name: 'Egusi Soup', category: 'Soup', price: 1800, costPrice: 600, description: 'Rich egusi soup with assorted meat', animation: { type: 'steam', enabled: true }, preparationTime: 10, unit: 'plate', stock: 30, sku: 'EGS-003' },
      { business: restaurant._id, name: 'Pounded Yam', category: 'Swallow', price: 500, costPrice: 150, description: 'Smooth pounded yam', preparationTime: 5, unit: 'wrap', stock: 60, sku: 'PYM-004' },
      { business: restaurant._id, name: 'Chapman', category: 'Drinks', price: 800, costPrice: 200, description: 'Classic Chapman cocktail', animation: { type: 'bubble', enabled: true }, preparationTime: 3, unit: 'cup', stock: 100, sku: 'CHP-005' },
      { business: restaurant._id, name: 'Zobo Drink', category: 'Drinks', price: 500, costPrice: 100, description: 'Fresh hibiscus drink', animation: { type: 'dew', enabled: true }, preparationTime: 2, unit: 'cup', stock: 80, sku: 'ZBD-006' },
      { business: restaurant._id, name: 'Chin Chin', category: 'Snacks', price: 300, costPrice: 100, description: 'Crunchy chin chin', animation: { type: 'sparkle', enabled: true }, unit: 'pack', stock: 200, sku: 'CCN-007' },
      { business: restaurant._id, name: 'Peppered Chicken', category: 'Protein', price: 1500, costPrice: 600, description: 'Spicy grilled peppered chicken', animation: { type: 'steam', enabled: true }, preparationTime: 8, unit: 'piece', stock: 50, sku: 'PPC-008' },
      { business: restaurant._id, name: 'Malt Drink', category: 'Drinks', price: 400, costPrice: 150, unit: 'bottle', stock: 120, barcode: '5000112637922', sku: 'MLT-009' },
      { business: restaurant._id, name: 'Pepper Soup', category: 'Soup', price: 2000, costPrice: 700, description: 'Spicy catfish pepper soup', animation: { type: 'steam', enabled: true }, preparationTime: 12, unit: 'bowl', stock: 25, sku: 'PPS-010' }
    ]);

    // Create tables
    await Table.create([
      { business: restaurant._id, number: '1', name: 'Table 1', capacity: 4, section: 'Indoor' },
      { business: restaurant._id, number: '2', name: 'Table 2', capacity: 4, section: 'Indoor' },
      { business: restaurant._id, number: '3', name: 'Table 3', capacity: 6, section: 'Indoor' },
      { business: restaurant._id, number: '4', name: 'Table 4', capacity: 2, section: 'Outdoor' },
      { business: restaurant._id, number: '5', name: 'Table 5', capacity: 8, section: 'Outdoor' },
      { business: restaurant._id, number: 'VIP-1', name: 'VIP Table 1', capacity: 6, section: 'VIP' },
      { business: restaurant._id, number: 'BAR-1', name: 'Bar Seat 1', capacity: 1, section: 'Bar' },
      { business: restaurant._id, number: 'BAR-2', name: 'Bar Seat 2', capacity: 1, section: 'Bar' }
    ]);

    // Create store inventory
    const storeItems = await InventoryStore.create([
      { business: restaurant._id, name: 'Long Grain Rice', category: 'Grains', unit: 'kg', quantityInStock: 50, quantityReceived: 50, costPrice: 800, reorderLevel: 10, sku: 'RICE-001' },
      { business: restaurant._id, name: 'Cooking Oil', category: 'Condiments', unit: 'litre', quantityInStock: 20, quantityReceived: 20, costPrice: 1200, reorderLevel: 5, sku: 'OIL-001' },
      { business: restaurant._id, name: 'Tomato Paste', category: 'Condiments', unit: 'kg', quantityInStock: 15, quantityReceived: 15, costPrice: 500, reorderLevel: 3, sku: 'TOM-001' },
      { business: restaurant._id, name: 'Chicken (Whole)', category: 'Protein', unit: 'kg', quantityInStock: 30, quantityReceived: 30, costPrice: 2500, reorderLevel: 8, sku: 'CHK-001' },
      { business: restaurant._id, name: 'Egusi Seeds', category: 'Grains', unit: 'kg', quantityInStock: 10, quantityReceived: 10, costPrice: 1500, reorderLevel: 2, sku: 'EGS-001' },
      { business: restaurant._id, name: 'Yam (Tubers)', category: 'Tubers', unit: 'kg', quantityInStock: 40, quantityReceived: 40, costPrice: 400, reorderLevel: 10, sku: 'YAM-001' },
      { business: restaurant._id, name: 'Palm Oil', category: 'Condiments', unit: 'litre', quantityInStock: 10, quantityReceived: 10, costPrice: 900, reorderLevel: 3, sku: 'PLM-001' },
      { business: restaurant._id, name: 'Fish (Catfish)', category: 'Protein', unit: 'kg', quantityInStock: 15, quantityReceived: 15, costPrice: 3000, reorderLevel: 5, sku: 'FSH-001' }
    ]);

    // Create kitchen inventory
    const kitchenItems = await InventoryKitchen.create([
      { business: restaurant._id, storeItem: storeItems[0]._id, name: 'Rice', unit: 'kg', quantityAvailable: 20, reorderLevel: 5 },
      { business: restaurant._id, storeItem: storeItems[1]._id, name: 'Cooking Oil', unit: 'litre', quantityAvailable: 8, reorderLevel: 2 },
      { business: restaurant._id, storeItem: storeItems[2]._id, name: 'Tomato Paste', unit: 'kg', quantityAvailable: 6, reorderLevel: 2 },
      { business: restaurant._id, storeItem: storeItems[3]._id, name: 'Chicken', unit: 'kg', quantityAvailable: 12, reorderLevel: 3 },
      { business: restaurant._id, storeItem: storeItems[4]._id, name: 'Egusi', unit: 'kg', quantityAvailable: 5, reorderLevel: 1 },
      { business: restaurant._id, storeItem: storeItems[5]._id, name: 'Yam', unit: 'kg', quantityAvailable: 15, reorderLevel: 4 },
      { business: restaurant._id, storeItem: storeItems[6]._id, name: 'Palm Oil', unit: 'litre', quantityAvailable: 4, reorderLevel: 1 }
    ]);

    // Create recipes
    const jollofProduct = products[0];
    const friedRiceProduct = products[1];
    const egusiProduct = products[2];
    const poundedYamProduct = products[3];

    await Recipe.create([
      {
        business: restaurant._id, product: jollofProduct._id, productName: jollofProduct.name,
        ingredients: [
          { kitchenItem: kitchenItems[0]._id, name: 'Rice', quantity: 0.3, unit: 'kg' },
          { kitchenItem: kitchenItems[1]._id, name: 'Cooking Oil', quantity: 0.05, unit: 'litre' },
          { kitchenItem: kitchenItems[2]._id, name: 'Tomato Paste', quantity: 0.1, unit: 'kg' },
          { kitchenItem: kitchenItems[3]._id, name: 'Chicken', quantity: 0.25, unit: 'kg' }
        ],
        preparationTime: 15, yield: 1
      },
      {
        business: restaurant._id, product: friedRiceProduct._id, productName: friedRiceProduct.name,
        ingredients: [
          { kitchenItem: kitchenItems[0]._id, name: 'Rice', quantity: 0.3, unit: 'kg' },
          { kitchenItem: kitchenItems[1]._id, name: 'Cooking Oil', quantity: 0.06, unit: 'litre' }
        ],
        preparationTime: 12
      },
      {
        business: restaurant._id, product: egusiProduct._id, productName: egusiProduct.name,
        ingredients: [
          { kitchenItem: kitchenItems[4]._id, name: 'Egusi', quantity: 0.1, unit: 'kg' },
          { kitchenItem: kitchenItems[6]._id, name: 'Palm Oil', quantity: 0.05, unit: 'litre' }
        ],
        preparationTime: 10
      },
      {
        business: restaurant._id, product: poundedYamProduct._id, productName: poundedYamProduct.name,
        ingredients: [
          { kitchenItem: kitchenItems[5]._id, name: 'Yam', quantity: 0.4, unit: 'kg' }
        ],
        preparationTime: 5
      }
    ]);

    console.log('\n✅ SEED DATA CREATED SUCCESSFULLY\n');
    console.log('==========================================');
    console.log('LOGIN CREDENTIALS:');
    console.log('==========================================');
    console.log('Owner:         owner@smartpos.com / password123');
    console.log('Manager:       manager@smartpos.com / password123');
    console.log('Cashier:       cashier@smartpos.com / password123');
    console.log('Kitchen Staff: kitchen@smartpos.com / password123');
    console.log('Waiter:        waiter@smartpos.com / password123');
    console.log('==========================================');
    console.log(`Restaurant ID: ${restaurant._id}`);
    console.log(`Retail ID:     ${retail._id}`);
    console.log('==========================================\n');

    await mongoose.disconnect();
    process.exit(0);
  } catch (error) {
    console.error('Seed error:', error);
    process.exit(1);
  }
}

seed();
