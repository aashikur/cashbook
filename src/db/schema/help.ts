/**
 * Help & Support FAQ and video tutorial schema tables.
 * Platform-wide knowledge base and video guides.
 */
import {
  pgTable,
  text,
  timestamp,
  boolean,
  integer,
  index,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { user } from "./auth";

// ─── FAQ Categories ────────────────────────────────────────────────────────────

export const faqCategories = pgTable(
  "faq_categories",
  {
    id: text("id").primaryKey(), // client-generated UUID
    name: text("name").notNull(),
    slug: text("slug").notNull().unique(),
    description: text("description"),
    icon: text("icon").notNull().default("HelpCircle"),
    sortOrder: integer("sort_order").notNull().default(0),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("faq_category_active_sort_idx").on(t.isActive, t.sortOrder),
  ]
);

export const faqCategoriesRelations = relations(faqCategories, ({ many }) => ({
  faqs: many(faqs),
}));

// ─── FAQ & Video Guide Items ───────────────────────────────────────────────────

export const faqs = pgTable(
  "faqs",
  {
    id: text("id").primaryKey(), // client-generated UUID
    categoryId: text("category_id")
      .notNull()
      .references(() => faqCategories.id, { onDelete: "cascade" }),
    question: text("question").notNull(),
    answer: text("answer").notNull(),
    videoUrl: text("video_url"),
    videoProvider: text("video_provider").notNull().default("youtube"),
    thumbnailUrl: text("thumbnail_url"),
    sortOrder: integer("sort_order").notNull().default(0),
    isFeatured: boolean("is_featured").notNull().default(false), // carousel in horizontal video strip
    isPublished: boolean("is_published").notNull().default(true),
    createdBy: text("created_by").references(() => user.id, { onDelete: "set null" }),
    updatedBy: text("updated_by").references(() => user.id, { onDelete: "set null" }),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (t) => [
    index("faqs_category_published_sort_idx").on(
      t.categoryId,
      t.isPublished,
      t.sortOrder
    ),
    index("faqs_featured_published_idx").on(t.isFeatured, t.isPublished),
  ]
);

export const faqsRelations = relations(faqs, ({ one }) => ({
  category: one(faqCategories, {
    fields: [faqs.categoryId],
    references: [faqCategories.id],
  }),
  createdByUser: one(user, {
    fields: [faqs.createdBy],
    references: [user.id],
  }),
  updatedByUser: one(user, {
    fields: [faqs.updatedBy],
    references: [user.id],
  }),
}));
