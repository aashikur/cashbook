import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { faqs, faqCategories } from "@/db/schema";
import { requireSuperAdmin } from "@/lib/admin-helpers";
import { asc, desc, eq } from "drizzle-orm";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createFaqSchema = z.object({
  id: z.string().uuid().optional(),
  categoryId: z.string().min(1, "Category ID is required"),
  question: z.string().trim().min(3, "Question is required").max(300),
  answer: z.string().trim().min(3, "Answer is required"),
  videoUrl: z.string().trim().url().optional().nullable().or(z.literal("")),
  videoProvider: z.string().trim().default("youtube"),
  thumbnailUrl: z.string().trim().url().optional().nullable().or(z.literal("")),
  sortOrder: z.number().int().optional().default(0),
  isFeatured: z.boolean().optional().default(false),
  isPublished: z.boolean().optional().default(true),
});

// GET /api/v1/admin/help/faqs (Super Admin)
export async function GET() {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const list = await db.query.faqs.findMany({
      orderBy: [asc(faqs.sortOrder), desc(faqs.createdAt)],
      with: {
        category: true,
      },
    });

    return NextResponse.json({ success: true, data: list });
  } catch (err) {
    console.error("Admin FAQs fetch failed:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch FAQs" },
      { status: 500 }
    );
  }
}

// POST /api/v1/admin/help/faqs (Super Admin)
export async function POST(req: NextRequest) {
  const authRes = await requireSuperAdmin();
  if (!authRes.success) return authRes.response;

  try {
    const body = await req.json();
    const validated = createFaqSchema.parse(body);

    // Verify category exists
    const categoryExists = await db.query.faqCategories.findFirst({
      where: eq(faqCategories.id, validated.categoryId),
    });

    if (!categoryExists) {
      return NextResponse.json(
        { success: false, error: "FAQ Category does not exist" },
        { status: 400 }
      );
    }

    const faqId = validated.id || crypto.randomUUID();

    const [created] = await db
      .insert(faqs)
      .values({
        id: faqId,
        categoryId: validated.categoryId,
        question: validated.question,
        answer: validated.answer,
        videoUrl: validated.videoUrl || null,
        videoProvider: validated.videoProvider || "youtube",
        thumbnailUrl: validated.thumbnailUrl || null,
        sortOrder: validated.sortOrder,
        isFeatured: validated.isFeatured,
        isPublished: validated.isPublished,
        createdBy: authRes.context.userId,
      })
      .returning();

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (err: unknown) {
    console.error("Admin FAQ create failed:", err);
    if (err instanceof z.ZodError) {
      return NextResponse.json(
        { success: false, error: err.errors[0]?.message || "Validation failed" },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "Failed to create FAQ" },
      { status: 500 }
    );
  }
}
