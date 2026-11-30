import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { faqCategories } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/admin-helpers";
import { asc, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createCategorySchema = z.object({
  id: z.string().uuid().optional(),
  name: z.string().trim().min(1, "Category name is required").max(60),
  slug: z.string().trim().min(1).max(70).optional(),
  description: z.string().trim().max(255).optional(),
  icon: z.string().trim().max(40).optional().default("HelpCircle"),
  sortOrder: z.number().int().optional().default(0),
  isActive: z.boolean().optional().default(true),
});

// GET /api/v1/admin/help/categories (Super Admin)
export async function GET() {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const list = await db.query.faqCategories.findMany({
      orderBy: [asc(faqCategories.sortOrder), asc(faqCategories.name)],
      with: {
        faqs: {
          columns: {
            id: true,
          },
        },
      },
    });

    const enriched = list.map((c) => ({
      ...c,
      faqCount: c.faqs.length,
    }));

    return NextResponse.json({ success: true, data: enriched });
  } catch (err) {
    console.error("Admin categories fetch failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch categories" },
      { status: 500 }
    );
  }
}

// POST /api/v1/admin/help/categories (Super Admin)
export async function POST(req: NextRequest) {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const body = await req.json();
    const validated = createCategorySchema.parse(body);

    const slug =
      validated.slug ||
      validated.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

    const categoryId = validated.id || crypto.randomUUID();

    const [created] = await db
      .insert(faqCategories)
      .values({
        id: categoryId,
        name: validated.name,
        slug,
        description: validated.description,
        icon: validated.icon,
        sortOrder: validated.sortOrder,
        isActive: validated.isActive,
      })
      .returning();

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (err: unknown) {
    console.error("Admin category create failed:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: err.errors[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "Failed to create category" },
      { status: 500 }
    );
  }
}
