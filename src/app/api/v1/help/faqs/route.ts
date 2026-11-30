import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { faqs, faqCategories } from "@/db/schema";
import { getSessionContext } from "@/lib/auth-helpers";
import { and, asc, eq, ilike, or } from "drizzle-orm";

export const dynamic = "force-dynamic";

// GET /api/v1/help/faqs?categoryId=...&featured=true&search=...
export async function GET(req: NextRequest) {
  const authRes = await getSessionContext();
  if (!authRes.success) return authRes.response;

  try {
    const { searchParams } = new URL(req.url);
    const categoryId = searchParams.get("categoryId");
    const featured = searchParams.get("featured");
    const search = searchParams.get("search")?.trim();

    const conditions = [eq(faqs.isPublished, true)];

    if (categoryId && categoryId !== "all") {
      conditions.push(eq(faqs.categoryId, categoryId));
    }

    if (featured === "true" || featured === "1") {
      conditions.push(eq(faqs.isFeatured, true));
    }

    if (search) {
      conditions.push(
        or(
          ilike(faqs.question, `%${search}%`),
          ilike(faqs.answer, `%${search}%`)
        )!
      );
    }

    const items = await db.query.faqs.findMany({
      where: and(...conditions),
      orderBy: [asc(faqs.sortOrder), asc(faqs.createdAt)],
      with: {
        category: {
          columns: {
            id: true,
            name: true,
            slug: true,
            icon: true,
          },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: items,
    });
  } catch (err) {
    console.error("Failed to fetch FAQs:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch FAQs" },
      { status: 500 }
    );
  }
}
