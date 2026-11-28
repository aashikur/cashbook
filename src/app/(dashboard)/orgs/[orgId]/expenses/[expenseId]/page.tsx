"use client";

import React, { use } from "react";
import BookLedgerView from "@/components/expenses/BookLedgerView";

type PageProps = {
  params: Promise<{ orgId: string; expenseId: string }>;
};

export default function ExpenseDetailPage({ params }: PageProps) {
  const { orgId, expenseId } = use(params);
  return <BookLedgerView orgId={orgId} expenseId={expenseId} />;
}
