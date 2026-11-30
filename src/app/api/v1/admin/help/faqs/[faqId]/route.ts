import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { faqs, faqCategories } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/admin-helpers";
import { eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ faqId: string }>;
};

const updateFaqSchema = z.object({
  categoryId: z.string().min(1).optional(),
  question: z.string().trim().min(3).max(300).optional(),
  answer: z.string().trim().min(3).optional(),
  videoUrl: z.string().trim().url().optional().nullable().or(z.literal("")),
  videoProvider: z.string().trim().optional(),
  thumbnailUrl: z.string().trim().url().optional().nullable().or(z.literal("")),
  sortOrder: z.number().int().optional(),
  isFeatured: z.boolean().optional(),
  isPublished: z.boolean().optional(),
});

// PATCH /api/v1/admin/help/faqs/:faqId (Super Admin)
export async function PATCH(req: NextRequest, { params }: RouteProps) {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const { faqId } = await params;
    const body = await req.json();
    const validated = updateFaqSchema.parse(body);

    const existing = await db.query.faqs.findFirst({
      where: eq(faqs.id, faqId),
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "FAQ not found" },
        { status: 404 }
      );
    }

    if (validated.categoryId) {
      const categoryExists = await db.query.faqCategories.findFirst({
        where: eq(faqCategories.id, validated.categoryId),
      });
      if (!categoryExists) {
        return NextResponse.json(
          { success: false, error: "FAQ Category does not exist" },
          { status: 400 }
        );
      }
    }

    const [updated] = await db
      .update(faqs)
      .set({
        ...validated,
        videoUrl:
          validated.videoUrl !== undefined ? validated.videoUrl || null : existing.videoUrl,
        thumbnailUrl:
          validated.thumbnailUrl !== undefined
            ? validated.thumbnailUrl || null
            : existing.thumbnailUrl,
        updatedBy: authRes.context.userId,
        updatedAt: new Date(),
      })
      .where(eq(faqs.id, faqId))
      .returning();

    return NextResponse.json({ success: true, data: updated });
  } catch (err: unknown) {
    console.error("Admin FAQ update failed:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: err.errors[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "Failed to update FAQ" },
      { status: 500 }
    );
  }
}

// DELETE /api/v1/admin/help/faqs/:faqId (Super Admin)
export async function DELETE(_req: NextRequest, { params }: RouteProps) {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const { faqId } = await params;

    const existing = await db.query.faqs.findFirst({
      where: eq(faqs.id, faqId),
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "FAQ not found" },
        { status: 404 }
      );
    }

    await db.delete(faqs).where(eq(faqs.id, faqId));

    return NextResponse.json({
      success: true,
      message: "FAQ deleted successfully",
    });
  } catch (err) {
    console.error("Admin FAQ delete failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to delete FAQ" },
      { status: 500 }
    );
  }
}
