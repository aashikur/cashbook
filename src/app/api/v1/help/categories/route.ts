import { NextResponse } from "next/server";
import { db } from "@/db";
import { faqCategories, faqs } from "@/db/schema";
import { getSessionContext } from "@/lib/auth-helpers";
import { and, asc, eq, sql } from "drizzle-orm";

export const dynamic = "force-dynamic";

// GET /api/v1/help/categories
export async function GET() {
  const authRes = await getSessionContext();
  if (!authRes.success) return authRes.response;

  try {
    // Fetch active categories with count of published FAQs
    const categoriesWithCounts = await db
      .select({
        id: faqCategories.id,
        name: faqCategories.name,
        slug: faqCategories.slug,
        description: faqCategories.description,
        icon: faqCategories.icon,
        sortOrder: faqCategories.sortOrder,
        faqCount: sql<number>`count(case when ${faqs.isPublished} = true then ${faqs.id} end)::int`,
      })
      .from(faqCategories)
      .leftJoin(faqs, eq(faqs.categoryId, faqCategories.id))
      .where(eq(faqCategories.isActive, true))
      .groupBy(faqCategories.id)
      .orderBy(asc(faqCategories.sortOrder), asc(faqCategories.name));

    return NextResponse.json({
      success: true,
      data: categoriesWithCounts,
    });
  } catch (err) {
    console.error("Failed to fetch help categories:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}
