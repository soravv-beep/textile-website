import dotenv from "dotenv";

dotenv.config();

import connectDB from "../config/db.js";
import Product from "../models/Product.js";
import Category from "../models/Category.js";

// Import existing frontend catalogue
import { products } from "../../src/data/catalog.js";

const seedProducts = async () => {
  try {
    await connectDB();

    console.log(`Total products found: ${products.length}`);

    let savedCount = 0;
    let skippedCount = 0;

    for (const item of products) {
      // Find category from MongoDB
      const categorySlug = item.category
        .toLowerCase()
        .replace(/\s+/g, "-");

      const category = await Category.findOne({
        slug: categorySlug,
      });

      if (!category) {
        console.log(`Category not found: ${item.category}`);
        skippedCount++;
        continue;
      }

      // Product data
      const productData = {
        catalogId: Number(item.id),
        sku: item.sku || `WH-${item.id}`,

        name: item.name,
        slug: item.slug,

        description: item.description || "",
        shortDescription: item.shortDescription || "",

        price: item.price,
        oldPrice: item.oldPrice ?? null,
        compareAtPrice: item.compareAtPrice ?? null,

        rating: item.rating || 0,
        reviews: item.reviews || 0,
        badge: item.badge || "",

        category: category._id,

        image: item.image || "",
        altImage: item.altImage || "",
        imageKind: item.imageKind || "",
        images: item.images || [],

        material: item.material || "",
        color: item.color || "",
        colors: item.colors || [],
        sizes: item.sizes || [],
        sizePrices: item.sizePrices || {},

        sizeClass: item.sizeClass || "",
        productType: item.productType || "",
        style: item.style || "",
        dmc: item.dmc || "",
        fabric: item.fabric || {},

        // Demo inventory for cart testing
        stock: 10,

        featured: item.featured || false,
        status: "active",
      };

      // Insert or update product
      await Product.findOneAndUpdate(
        { slug: item.slug },
        { $set: productData },
        {
          upsert: true,
          returnDocument: "after",
          runValidators: true,
        }
      );

      savedCount++;
      console.log(`Saved: ${item.name}`);
    }

    console.log("--------------------------------");
    console.log("Product seeding completed!");
    console.log(`Total products: ${products.length}`);
    console.log(`Saved/Updated: ${savedCount}`);
    console.log(`Skipped: ${skippedCount}`);
    console.log("--------------------------------");

    process.exit(0);
  } catch (error) {
    console.error("Seeding error:", error);
    process.exit(1);
  }
};

seedProducts();
