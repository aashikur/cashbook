import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { faqs } from "@/db/schema";
import { getSessionContext } from "@/lib/auth-helpers";
import { and, eq } from "drizzle-orm";

export const dynamic = "force-dynamic";

type RouteProps = {
  params: Promise<{ faqId: string }>;
};

// GET /api/v1/help/faqs/:faqId
export async function GET(_req: NextRequest, { params }: RouteProps) {
  const authRes = await getSessionContext();
  if (!authRes.success) return authRes.response;

  try {
    const { faqId } = await params;

    const item = await db.query.faqs.findFirst({
      where: and(eq(faqs.id, faqId), eq(faqs.isPublished, true)),
      with: {
        category: true,
      },
    });

    if (!item) {
      return NextResponse.json(
        { success: false, error: "FAQ not found" },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: item,
    });
  } catch (err) {
    console.error("Failed to fetch FAQ item:", err);
    return NextResponse.json(
      { success: false, error: "Failed to fetch FAQ item" },
      { status: 500 }
    );
  }
}
