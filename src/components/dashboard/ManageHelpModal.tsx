"use client";

import React, { useState, useEffect, useCallback } from "react";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import { confirmDialog } from "@/store/confirm-store";
import {
  Check,
  Edit2,
  HelpCircle,
  Play,
  Plus,
  Search,
  Star,
  Trash2,
  Video,
  X,
} from "lucide-react";

interface FaqCategoryItem {
  id: string;
  name: string;
  slug: string;
  description?: string | null;
  sortOrder: number;
  isActive: boolean;
  faqCount?: number;
}

interface FaqItem {
  id: string;
  categoryId: string;
  question: string;
  answer: string;
  videoUrl?: string | null;
  videoProvider?: string;
  thumbnailUrl?: string | null;
  sortOrder: number;
  isFeatured: boolean;
  isPublished: boolean;
  category?: {
    id: string;
    name: string;
  };
}

interface ManageHelpModalProps {
  isOpen: boolean;
  onClose: () => void;
  onChanged?: () => void;
}

export default function ManageHelpModal({
  isOpen,
  onClose,
  onChanged,
}: ManageHelpModalProps) {
  const [activeTab, setActiveTab] = useState<"faqs" | "categories">("faqs");
  const [categories, setCategories] = useState<FaqCategoryItem[]>([]);
  const [faqs, setFaqs] = useState<FaqItem[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [searchQuery, setSearchQuery] = useState("");

  // FAQ Form State (Create / Edit)
  const [isEditingFaq, setIsEditingFaq] = useState(false);
  const [editingFaqId, setEditingFaqId] = useState<string | null>(null);
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");
  const [faqCategoryId, setFaqCategoryId] = useState("");
  const [faqVideoUrl, setFaqVideoUrl] = useState("");
  const [faqIsFeatured, setFaqIsFeatured] = useState(false);
  const [faqIsPublished, setFaqIsPublished] = useState(true);

  // Category Form State
  const [newCatName, setNewCatName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");

  const fetchData = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [catRes, faqRes] = await Promise.all([
        fetch("/api/v1/admin/help/categories"),
        fetch("/api/v1/admin/help/faqs"),
      ]);

      if (catRes.ok) {
        const catJson = await catRes.json();
        setCategories(catJson.data || []);
      }
      if (faqRes.ok) {
        const faqJson = await faqRes.json();
        setFaqs(faqJson.data || []);
      }
    } catch {
      setError("Failed to load help data from server");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (isOpen) {
      fetchData();
      setIsEditingFaq(false);
      setEditingFaqId(null);
    }
  }, [isOpen, fetchData]);

  if (!isOpen) return null;

  // Reset FAQ Form
  function openCreateFaq() {
    setEditingFaqId(null);
    setFaqQuestion("");
    setFaqAnswer("");
    setFaqCategoryId(categories[0]?.id || "");
    setFaqVideoUrl("");
    setFaqIsFeatured(false);
    setFaqIsPublished(true);
    setError("");
    setIsEditingFaq(true);
  }

  function openEditFaq(faq: FaqItem) {
    setEditingFaqId(faq.id);
    setFaqQuestion(faq.question);
    setFaqAnswer(faq.answer);
    setFaqCategoryId(faq.categoryId);
    setFaqVideoUrl(faq.videoUrl || "");
    setFaqIsFeatured(faq.isFeatured);
    setFaqIsPublished(faq.isPublished);
    setError("");
    setIsEditingFaq(true);
  }

  // Handle FAQ Submit (Create or Update)
  async function handleFaqSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!faqQuestion.trim() || !faqAnswer.trim() || !faqCategoryId) {
      setError("Please fill in Question, Answer, and select a Category.");
      return;
    }

    setLoading(true);
    setError("");

    const payload = {
      categoryId: faqCategoryId,
      question: faqQuestion.trim(),
      answer: faqAnswer.trim(),
      videoUrl: faqVideoUrl.trim() || null,
      videoProvider: "youtube",
      isFeatured: faqIsFeatured,
      isPublished: faqIsPublished,
    };

    try {
      const url = editingFaqId
        ? `/api/v1/admin/help/faqs/${editingFaqId}`
        : "/api/v1/admin/help/faqs";
      const method = editingFaqId ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || "Failed to save FAQ");
      }

      await fetchData();
      setIsEditingFaq(false);
      setEditingFaqId(null);
      onChanged?.();
    } catch (err: any) {
      setError(err.message || "Failed to save FAQ");
    } finally {
      setLoading(false);
    }
  }

  // Handle FAQ Delete
  async function handleDeleteFaq(faq: FaqItem) {
    const confirmed = await confirmDialog({
      title: "Delete FAQ?",
      description: `Are you sure you want to delete "${faq.question}"? This action cannot be undone.`,
      confirmText: "Delete",
      cancelText: "Cancel",
      variant: "danger",
    });
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/help/faqs/${faq.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await fetchData();
        onChanged?.();
      } else {
        const errJson = await res.json().catch(() => null);
        setError(errJson?.error || "Failed to delete FAQ");
      }
    } catch {
      setError("Failed to delete FAQ");
    } finally {
      setLoading(false);
    }
  }

  // Handle Category Create
  async function handleCreateCategory(e: React.FormEvent) {
    e.preventDefault();
    const name = newCatName.trim();
    if (!name) return;

    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/admin/help/categories", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || "Failed to create category");
      }

      setNewCatName("");
      await fetchData();
      onChanged?.();
    } catch (err: any) {
      setError(err.message || "Failed to create category");
    } finally {
      setLoading(false);
    }
  }

  // Handle Category Rename
  async function handleRenameCategory(cat: FaqCategoryItem) {
    const trimmed = editingCatName.trim();
    if (!trimmed || trimmed === cat.name) {
      setEditingCatId(null);
      return;
    }

    setLoading(true);
    setError("");
    try {
      const res = await fetch(`/api/v1/admin/help/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: trimmed }),
      });

      if (!res.ok) {
        const errJson = await res.json().catch(() => null);
        throw new Error(errJson?.error || "Failed to rename category");
      }

      setEditingCatId(null);
      await fetchData();
      onChanged?.();
    } catch (err: any) {
      setError(err.message || "Failed to rename category");
    } finally {
      setLoading(false);
    }
  }

  // Handle Category Delete
  async function handleDeleteCategory(cat: FaqCategoryItem) {
    const count = cat.faqCount || 0;
    const confirmed = await confirmDialog({
      title: "Delete Category?",
      description: count > 0
        ? `Deleting "${cat.name}" will also permanently delete its ${count} associated FAQ question(s). Are you sure?`
        : `Are you sure you want to delete category "${cat.name}"?`,
      confirmText: "Delete Category",
      cancelText: "Cancel",
      variant: "danger",
    });
    if (!confirmed) return;

    setLoading(true);
    try {
      const res = await fetch(`/api/v1/admin/help/categories/${cat.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        await fetchData();
        onChanged?.();
      } else {
        const errJson = await res.json().catch(() => null);
        setError(errJson?.error || "Failed to delete category");
      }
    } catch {
      setError("Failed to delete category");
    } finally {
      setLoading(false);
    }
  }

  const filteredFaqs = faqs.filter((f) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    return (
      f.question.toLowerCase().includes(q) ||
      f.answer.toLowerCase().includes(q) ||
      f.category?.name.toLowerCase().includes(q)
    );
  });

  return (
    <ResponsiveModal
      isOpen={isOpen}
      onClose={onClose}
      title="Help & FAQs Management"
      subtitle="Super Admin knowledge base & video tutorial management"
      icon={<HelpCircle size={18} />}
      iconClassName="bg-purple-50 text-purple-600 dark:bg-purple-950/40 dark:text-purple-400 border border-purple-200 dark:border-purple-800"
      maxWidthClassName="sm:max-w-2xl"
    >
      <div className="flex flex-col gap-4">
        {/* Navigation Tabs */}
        <div className="flex bg-subtle p-1 rounded-2xl">
          <button
            type="button"
            onClick={() => {
              setActiveTab("faqs");
              setIsEditingFaq(false);
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "faqs"
                ? "bg-surface text-txt-main shadow-xs"
                : "text-txt-secondary hover:text-txt-main"
            }`}
          >
            <HelpCircle size={14} />
            <span>FAQs & Videos ({faqs.length})</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("categories");
              setIsEditingFaq(false);
            }}
            className={`flex-1 flex items-center justify-center gap-1.5 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
              activeTab === "categories"
                ? "bg-surface text-txt-main shadow-xs"
                : "text-txt-secondary hover:text-txt-main"
            }`}
          >
            <span>Categories ({categories.length})</span>
          </button>
        </div>

        {error && (
          <div className="bg-cash-out-light border border-cash-out-border text-cash-out text-xs px-3.5 py-2.5 rounded-xl flex items-center justify-between">
            <span>{error}</span>
            <button
              type="button"
              onClick={() => setError("")}
              className="text-cash-out hover:opacity-75"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* ─── TAB 1: FAQS & VIDEOS ─────────────────────────────────────────── */}
        {activeTab === "faqs" && (
          <div className="flex flex-col gap-3">
            {isEditingFaq ? (
              /* Create / Edit FAQ Form */
              <form onSubmit={handleFaqSubmit} className="flex flex-col gap-3.5 bg-subtle/50 border border-border-default rounded-2xl p-4">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-txt-main">
                    {editingFaqId ? "Edit FAQ & Video Guide" : "Create New FAQ"}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setIsEditingFaq(false)}
                    className="text-xs font-semibold text-txt-muted hover:text-txt-main"
                  >
                    Cancel
                  </button>
                </div>

                {/* Category Select */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
                    Category <span className="text-cash-out">*</span>
                  </label>
                  <select
                    required
                    value={faqCategoryId}
                    onChange={(e) => setFaqCategoryId(e.target.value)}
                    className="bg-surface border border-border-default rounded-xl px-3.5 py-2 text-xs font-semibold text-txt-main focus:outline-none focus:border-primary transition-colors cursor-pointer"
                  >
                    {categories.length === 0 && (
                      <option value="">No categories available - please add one</option>
                    )}
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Question */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
                    Question <span className="text-cash-out">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. How to record backdated transactions?"
                    value={faqQuestion}
                    onChange={(e) => setFaqQuestion(e.target.value)}
                    className="bg-surface border border-border-default rounded-xl px-3.5 py-2 text-xs font-semibold text-txt-main focus:outline-none focus:border-primary transition-colors"
                  />
                </div>

                {/* Answer */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary">
                    Answer <span className="text-cash-out">*</span>
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="Provide a clear, helpful guide for users..."
                    value={faqAnswer}
                    onChange={(e) => setFaqAnswer(e.target.value)}
                    className="bg-surface border border-border-default rounded-xl px-3.5 py-2 text-xs text-txt-main focus:outline-none focus:border-primary transition-colors leading-relaxed"
                  />
                </div>

                {/* Video URL */}
                <div className="flex flex-col gap-1">
                  <label className="text-[11px] font-bold uppercase tracking-wider text-txt-secondary flex items-center gap-1.5">
                    <Video size={13} className="text-red-500" />
                    <span>YouTube / Video Guide URL (Optional)</span>
                  </label>
                  <input
                    type="url"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={faqVideoUrl}
                    onChange={(e) => setFaqVideoUrl(e.target.value)}
                    className="bg-surface border border-border-default rounded-xl px-3.5 py-2 text-xs text-txt-main focus:outline-none focus:border-primary transition-colors"
                  />
                </div>

                {/* Toggles: Featured in Carousel & Published */}
                <div className="flex items-center gap-6 pt-1">
                  <label className="flex items-center gap-2 cursor-pointer touch-manipulation">
                    <input
                      type="checkbox"
                      checked={faqIsFeatured}
                      onChange={(e) => setFaqIsFeatured(e.target.checked)}
                      className="w-4 h-4 rounded text-primary border-border-default focus:ring-primary"
                    />
                    <span className="text-xs font-medium text-txt-main flex items-center gap-1">
                      <Star size={13} className="text-amber-500 fill-amber-500" />
                      <span>Featured in Top Video Carousel</span>
                    </span>
                  </label>

                  <label className="flex items-center gap-2 cursor-pointer touch-manipulation">
                    <input
                      type="checkbox"
                      checked={faqIsPublished}
                      onChange={(e) => setFaqIsPublished(e.target.checked)}
                      className="w-4 h-4 rounded text-primary border-border-default focus:ring-primary"
                    />
                    <span className="text-xs font-medium text-txt-main">
                      Published
                    </span>
                  </label>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setIsEditingFaq(false)}
                    className="px-4 py-2 rounded-xl text-xs font-semibold text-txt-secondary hover:bg-subtle transition-colors cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={loading}
                    className="px-5 py-2 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold transition-all shadow-xs cursor-pointer disabled:opacity-50"
                  >
                    {loading ? "Saving..." : editingFaqId ? "Update FAQ" : "Create FAQ"}
                  </button>
                </div>
              </form>
            ) : (
              /* FAQ List View */
              <>
                <div className="flex items-center justify-between gap-2">
                  <div className="relative flex-1">
                    <Search
                      size={14}
                      className="absolute left-3 top-1/2 -translate-y-1/2 text-txt-muted pointer-events-none"
                    />
                    <input
                      type="text"
                      placeholder="Search FAQs..."
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="w-full h-9 pl-8 pr-3 bg-subtle border border-border-default rounded-xl text-xs font-medium text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary transition-all"
                    />
                  </div>
                  <button
                    type="button"
                    onClick={openCreateFaq}
                    className="h-9 px-3.5 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all shrink-0 cursor-pointer touch-manipulation"
                  >
                    <Plus size={14} />
                    <span>Add FAQ</span>
                  </button>
                </div>

                {filteredFaqs.length === 0 ? (
                  <div className="p-8 text-center bg-subtle/50 rounded-2xl border border-dashed border-border-default">
                    <p className="text-xs font-semibold text-txt-secondary">
                      No FAQs created yet. Tap &apos;Add FAQ&apos; to create your first guide.
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2 max-h-[50vh] overflow-y-auto pr-1">
                    {filteredFaqs.map((faq) => (
                      <div
                        key={faq.id}
                        className="p-3 bg-surface border border-border-default rounded-xl shadow-2xs flex flex-col gap-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="flex-1 min-w-0">
                            <h4 className="text-xs font-bold text-txt-main leading-snug">
                              {faq.question}
                            </h4>
                            <div className="flex items-center gap-1.5 flex-wrap mt-1">
                              <span className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-primary-light text-primary border border-primary-border">
                                {faq.category?.name || "General"}
                              </span>
                              {faq.videoUrl && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-red-50 text-red-600 border border-red-200">
                                  <Play size={8} fill="currentColor" />
                                  <span>Video Guide</span>
                                </span>
                              )}
                              {faq.isFeatured && (
                                <span className="inline-flex items-center gap-1 text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200">
                                  <Star size={8} className="fill-amber-500" />
                                  <span>Featured Carousel</span>
                                </span>
                              )}
                              {!faq.isPublished && (
                                <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-subtle text-txt-muted border border-border-default">
                                  Draft
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              onClick={() => openEditFaq(faq)}
                              className="p-1.5 rounded-lg text-txt-secondary hover:text-primary hover:bg-subtle transition-colors cursor-pointer"
                              title="Edit FAQ"
                            >
                              <Edit2 size={14} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteFaq(faq)}
                              className="p-1.5 rounded-lg text-txt-secondary hover:text-cash-out hover:bg-cash-out-light transition-colors cursor-pointer"
                              title="Delete FAQ"
                            >
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </div>

                        <p className="text-xs text-txt-secondary line-clamp-2 leading-relaxed">
                          {faq.answer}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ─── TAB 2: CATEGORIES ───────────────────────────────────────────── */}
        {activeTab === "categories" && (
          <div className="flex flex-col gap-3">
            {/* Add Category Input Bar */}
            <form onSubmit={handleCreateCategory} className="flex gap-2">
              <input
                type="text"
                placeholder="New category name (e.g. Basics, Security)..."
                value={newCatName}
                onChange={(e) => setNewCatName(e.target.value)}
                className="flex-1 h-9 px-3.5 bg-subtle border border-border-default rounded-xl text-xs font-semibold text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary transition-all"
              />
              <button
                type="submit"
                disabled={loading || !newCatName.trim()}
                className="h-9 px-4 rounded-xl bg-primary hover:bg-primary-hover text-white text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all shrink-0 cursor-pointer disabled:opacity-50"
              >
                <Plus size={14} />
                <span>Add</span>
              </button>
            </form>

            {/* Categories List */}
            <div className="bg-surface border border-border-default rounded-xl divide-y divide-border-subtle overflow-hidden">
              {categories.length === 0 ? (
                <div className="p-6 text-center text-xs text-txt-muted">
                  No categories found.
                </div>
              ) : (
                categories.map((cat) => {
                  const isEditing = editingCatId === cat.id;
                  return (
                    <div
                      key={cat.id}
                      className="px-4 py-2.5 flex items-center justify-between gap-3 text-xs"
                    >
                      {isEditing ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editingCatName}
                            onChange={(e) => setEditingCatName(e.target.value)}
                            className="flex-1 h-8 px-2.5 bg-subtle border border-border-default rounded-lg text-xs font-semibold text-txt-main focus:outline-none focus:border-primary"
                            autoFocus
                          />
                          <button
                            type="button"
                            onClick={() => handleRenameCategory(cat)}
                            className="p-1.5 rounded-lg bg-primary text-white hover:bg-primary-hover cursor-pointer"
                          >
                            <Check size={13} />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingCatId(null)}
                            className="p-1.5 rounded-lg text-txt-muted hover:text-txt-main cursor-pointer"
                          >
                            <X size={13} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <div className="flex items-center gap-2 min-w-0">
                            <span className="font-semibold text-txt-main truncate">
                              {cat.name}
                            </span>
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-subtle text-txt-muted border border-border-default">
                              {cat.faqCount || 0} FAQs
                            </span>
                          </div>

                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => {
                                setEditingCatId(cat.id);
                                setEditingCatName(cat.name);
                              }}
                              className="p-1.5 rounded-lg text-txt-secondary hover:text-primary hover:bg-subtle transition-colors cursor-pointer"
                              title="Rename Category"
                            >
                              <Edit2 size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCategory(cat)}
                              className="p-1.5 rounded-lg text-txt-secondary hover:text-cash-out hover:bg-cash-out-light transition-colors cursor-pointer"
                              title="Delete Category"
                            >
                              <Trash2 size={13} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  );
                })
              )}
            </div>
          </div>
        )}
      </div>
    </ResponsiveModal>
  );
}
