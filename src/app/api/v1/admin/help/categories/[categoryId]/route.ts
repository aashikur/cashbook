import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { faqCategories } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/admin-helpers";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ categoryId: string }>;
};

const updateCategorySchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  slug: z.string().trim().min(1).max(70).optional(),
  description: z.string().trim().max(255).optional().nullable(),
  icon: z.string().trim().max(40).optional(),
  sortOrder: z.number().int().optional(),
  isActive: z.boolean().optional(),
});

// PATCH /api/v1/admin/help/categories/:categoryId
export async function PATCH(req: NextRequest, { params }: RouteProps) {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const { categoryId } = await params;
    const body = await req.json();
    const validated = updateCategorySchema.parse(body);

    const existing = await db.query.faqCategories.findFirst({
      where: eq(faqCategories.id, categoryId),
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 }
      );
    }

    const [updated] = await db
      .update(faqCategories)
      .set({
        ...validated,
        updatedAt: new Date(),
      })
      .where(eq(faqCategories.id, categoryId))
      .returning();

    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    console.error("Admin category update failed:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: err.errors[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "Failed to update category" },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/admin/help/categories/:categoryId
export async function DELETE(_req: NextRequest, { params }: RouteProps) {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const { categoryId } = await params;

    const existing = await db.query.faqCategories.findFirst({
      where: eq(faqCategories.id, categoryId),
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "Category not found" },
        { status: 404 }
      );
    }

    await db.delete(faqCategories).where(eq(faqCategories.id, categoryId));

    return NextResponse.json({
      success: true,
      message: "Category and associated FAQs deleted successfully",
    });
  } catch (err) {
    console.error("Admin category delete failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to delete category" },
      { status: 500 }
    );
  }
}
