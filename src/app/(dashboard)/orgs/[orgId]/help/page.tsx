"use client";

import React, { use, useState, useMemo, useEffect } from "react";
import Link from "next/link";
import { useAppStore } from "@/store/app-store";
import AppHeader from "@/components/layout/AppHeader";
import BottomNav from "@/components/layout/BottomNav";
import ResponsiveModal from "@/components/ui/ResponsiveModal";
import {
  ArrowLeft,
  ChevronRight,
  ChevronDown,
  HelpCircle,
  Mail,
  MessageCircle,
  Play,
  Search,
  Video,
  X,
} from "lucide-react";

type PageProps = {
  params: Promise<{ orgId: string }>;
};

interface HelpVideoItem {
  id: string;
  title: string;
  youtubeId?: string;
  videoUrl?: string;
  thumbnailUrl?: string;
  duration?: string;
}

interface HelpFaqItem {
  id: string;
  categoryId: string;
  categoryName: string;
  question: string;
  answer: string;
  videoUrl?: string;
}

// Initial mock & fallback data ready for database / API sync
const DEFAULT_VIDEOS: HelpVideoItem[] = [
  {
    id: "v1",
    title: "How to use CashBook App?",
    youtubeId: "dQw4w9WgXcQ", // fallback placeholder
    thumbnailUrl: "",
    duration: "2:45",
  },
  {
    id: "v2",
    title: "What is Business Profile?",
    youtubeId: "dQw4w9WgXcQ",
    thumbnailUrl: "",
    duration: "1:30",
  },
  {
    id: "v3",
    title: "How to record Cash In & Cash Out?",
    youtubeId: "dQw4w9WgXcQ",
    thumbnailUrl: "",
    duration: "3:15",
  },
  {
    id: "v4",
    title: "How to export monthly PDF statements?",
    youtubeId: "dQw4w9WgXcQ",
    thumbnailUrl: "",
    duration: "2:10",
  },
];

const DEFAULT_CATEGORIES = [
  { id: "all", name: "All", count: 12 },
  { id: "basics", name: "Basics", count: 4 },
  { id: "business", name: "Business Profile", count: 3 },
  { id: "entries", name: "Cash Entries", count: 3 },
  { id: "security", name: "Security & Sync", count: 2 },
];

const DEFAULT_FAQS: HelpFaqItem[] = [
  {
    id: "f1",
    categoryId: "basics",
    categoryName: "Basics",
    question: "How to use CashBook App?",
    answer:
      "CashBook helps you track all business cash flows. Start by creating a Book (Ledger) for your project or shop, then use the green Cash In (+) and red Cash Out (-) buttons to log daily income and expenses with receipts.",
  },
  {
    id: "f2",
    categoryId: "entries",
    categoryName: "Cash Entries",
    question: "How to do backdated entries?",
    answer:
      "When adding an entry via Cash In or Cash Out, tap the Date bar at the top of the entry modal. Select any previous calendar date and time. CashBook will automatically recalculate running ledger balances chronologically.",
  },
  {
    id: "f3",
    categoryId: "basics",
    categoryName: "Basics",
    question: "How to view daily or monthly data in a book?",
    answer:
      "Inside any Book, tap the Date Filter chip at the top. You can choose 'This Month', 'Last Month', 'Today', or specify a custom start and end date range.",
  },
  {
    id: "f4",
    categoryId: "business",
    categoryName: "Business Profile",
    question: "How to Change Business Name or Currency?",
    answer:
      "Navigate to Settings > Business Profile. As an Administrator, you can update your business display name, description, and base currency (e.g. BDT ৳ or USD $).",
  },
  {
    id: "f5",
    categoryId: "security",
    categoryName: "Security & Sync",
    question: "Does CashBook work without internet?",
    answer:
      "Yes! CashBook is local-first. All books, transactions, and categories are saved instantly to your device's IndexedDB. When internet connection returns, background sync automatically uploads pending records to the cloud.",
  },
  {
    id: "f6",
    categoryId: "entries",
    categoryName: "Cash Entries",
    question: "How to attach and compress receipt photos?",
    answer:
      "Tap 'Attach Receipt Photo' inside the Cash In or Cash Out modal. CashBook automatically compresses the image to high-efficiency WebP format to save bandwidth and storage while preserving document clarity.",
  },
  {
    id: "f7",
    categoryId: "business",
    categoryName: "Business Profile",
    question: "How to invite team members and set permissions?",
    answer:
      "Go to Settings > Team & Access Control. Enter your teammate's email and choose their role: 'Admin' (full edit & manage) or 'Viewer' (read-only audit access).",
  },
];

export default function HelpPage({ params }: PageProps) {
  const { orgId } = use(params);
  const { activeOrg } = useAppStore();

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCategoryId, setSelectedCategoryId] = useState("all");
  const [expandedFaqId, setExpandedFaqId] = useState<string | null>(null);
  const [activeVideo, setActiveVideo] = useState<HelpVideoItem | null>(null);

  // Database-backed categories & FAQs if available from API
  const [categories, setCategories] = useState(DEFAULT_CATEGORIES);
  const [faqsList, setFaqsList] = useState(DEFAULT_FAQS);
  const [videosList, setVideosList] = useState(DEFAULT_VIDEOS);

  useEffect(() => {
    // Try to load server FAQs and categories
    async function loadData() {
      try {
        const [catRes, faqRes] = await Promise.all([
          fetch("/api/v1/help/categories"),
          fetch("/api/v1/help/faqs"),
        ]);

        if (catRes.ok) {
          const catJson = await catRes.json();
          if (Array.isArray(catJson.data) && catJson.data.length > 0) {
            const totalCount = catJson.data.reduce(
              (acc: number, c: { faqCount?: number }) => acc + (c.faqCount || 0),
              0
            );
            setCategories([
              { id: "all", name: "All", count: totalCount },
              ...catJson.data.map((c: { id: string; name: string; faqCount?: number }) => ({
                id: c.id,
                name: c.name,
                count: c.faqCount || 0,
              })),
            ]);
          }
        }

        if (faqRes.ok) {
          const faqJson = await faqRes.json();
          if (Array.isArray(faqJson.data) && faqJson.data.length > 0) {
            setFaqsList(
              faqJson.data.map((item: any) => ({
                id: item.id,
                categoryId: item.categoryId,
                categoryName: item.category?.name || "General",
                question: item.question,
                answer: item.answer,
                videoUrl: item.videoUrl,
              }))
            );

            // Filter videos from FAQs that have videoUrl
            const withVideo = faqJson.data
              .filter((item: any) => item.videoUrl)
              .map((item: any) => ({
                id: item.id,
                title: item.question,
                videoUrl: item.videoUrl,
                duration: "Video Guide",
              }));
            if (withVideo.length > 0) {
              setVideosList(withVideo);
            }
          }
        }
      } catch {
        // Fallback to DEFAULT_VIDEOS & DEFAULT_FAQS gracefully
      }
    }

    loadData();
  }, []);

  // Filter FAQs by search query and category
  const filteredFaqs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return faqsList.filter((item) => {
      const matchesCat =
        selectedCategoryId === "all" || item.categoryId === selectedCategoryId;
      if (!matchesCat) return false;

      if (!q) return true;
      return (
        item.question.toLowerCase().includes(q) ||
        item.answer.toLowerCase().includes(q) ||
        item.categoryName.toLowerCase().includes(q)
      );
    });
  }, [faqsList, searchQuery, selectedCategoryId]);

  return (
    <div className="min-h-screen flex flex-col bg-canvas pb-28">
      <AppHeader />

      <main className="max-w-xl mx-auto w-full px-4 pt-5 flex flex-col gap-5 flex-1">
        {/* Contextual Header */}
        <div className="flex items-center gap-3">
          <Link
            href="/dashboard"
            className="relative w-10 h-10 rounded-full bg-surface border border-border-default flex items-center justify-center text-txt-secondary hover:text-txt-main hover:bg-subtle active:scale-95 transition-all shadow-2xs shrink-0 touch-manipulation before:absolute before:-inset-1.5 before:content-['']"
            title="Back to Books"
            aria-label="Back to Books"
          >
            <ArrowLeft size={18} />
          </Link>
          <div className="min-w-0">
            <h1 className="text-lg font-bold text-txt-main tracking-tight">
              Help & Support
            </h1>
            <p className="text-xs text-txt-secondary">
              Guides, video tutorials & frequently asked questions
            </p>
          </div>
        </div>

        {/* Search Bar */}
        <div className="relative">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-txt-muted pointer-events-none"
          />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search questions or topics..."
            className="w-full h-11 pl-10 pr-9 bg-surface border border-border-default rounded-2xl text-sm font-medium text-txt-main placeholder:text-txt-muted focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/10 transition-all shadow-xs"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 p-1 text-txt-muted hover:text-txt-main transition-colors"
            >
              <X size={15} />
            </button>
          )}
        </div>

        {/* Section 1: Frequently Asked Questions / Horizontal Video Panel */}
        <section className="flex flex-col gap-2.5">
          <div className="flex items-center justify-between">
            <h2 className="text-xs font-bold uppercase tracking-wider text-txt-muted flex items-center gap-1.5">
              <Video size={14} className="text-primary" />
              <span>Video Tutorials</span>
            </h2>
            <span className="text-[11px] font-medium text-txt-muted">
              Swipe to explore
            </span>
          </div>

          {/* Horizontal Infinite-Scroll / Swipe Strip */}
          <div className="flex gap-3.5 overflow-x-auto pb-2 pt-1 -mx-4 px-4 scroll-smooth no-scrollbar snap-x snap-mandatory">
            {videosList.map((video) => (
              <div
                key={video.id}
                onClick={() => setActiveVideo(video)}
                className="snap-start shrink-0 w-64 bg-surface border border-border-default rounded-2xl overflow-hidden shadow-xs hover:border-primary/50 transition-all cursor-pointer group active:scale-[0.98] touch-manipulation flex flex-col"
              >
                {/* Thumbnail Preview Area with Red YouTube-style Play Button */}
                <div className="relative h-36 bg-gradient-to-br from-slate-800 via-indigo-950 to-slate-900 flex items-center justify-center overflow-hidden">
                  <div className="w-12 h-9 rounded-xl bg-red-600 flex items-center justify-center text-white shadow-lg group-hover:scale-110 transition-transform">
                    <Play size={18} fill="currentColor" className="ml-0.5" />
                  </div>
                  {video.duration && (
                    <span className="absolute bottom-2 right-2 px-1.5 py-0.5 rounded bg-black/75 text-[10px] font-bold text-white">
                      {video.duration}
                    </span>
                  )}
                  <span className="absolute top-2 left-2 text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-white/20 text-white backdrop-blur-xs">
                    Tutorial
                  </span>
                </div>

                {/* Video Title */}
                <div className="p-3 flex-1 flex flex-col justify-between">
                  <h3 className="text-xs font-bold text-txt-main line-clamp-2 leading-snug group-hover:text-primary transition-colors">
                    {video.title}
                  </h3>
                  <p className="text-[11px] text-txt-muted mt-1.5 flex items-center gap-1">
                    <span>Watch video</span>
                    <ChevronRight size={12} />
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        {/* Section 2: Categories Filter Pills */}
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-txt-muted">
            Categories
          </h2>
          <div className="flex items-center gap-2 overflow-x-auto pb-1 -mx-4 px-4 no-scrollbar">
            {categories.map((cat) => {
              const isActive = selectedCategoryId === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setSelectedCategoryId(cat.id)}
                  className={`h-9 px-3.5 rounded-full text-xs font-semibold whitespace-nowrap transition-all cursor-pointer shrink-0 touch-manipulation ${
                    isActive
                      ? "bg-primary-light text-primary border border-primary font-bold shadow-xs"
                      : "bg-surface border border-border-default text-txt-secondary hover:text-txt-main hover:bg-subtle"
                  }`}
                >
                  {cat.name} ({cat.count})
                </button>
              );
            })}
          </div>
        </section>

        {/* Section 3: FAQ Questions List */}
        <section className="flex flex-col gap-2">
          <h2 className="text-xs font-bold uppercase tracking-wider text-txt-muted">
            Questions & Answers
          </h2>

          {filteredFaqs.length === 0 ? (
            <div className="bg-surface border border-border-default rounded-2xl p-8 text-center flex flex-col items-center gap-2">
              <HelpCircle size={32} className="text-txt-muted" />
              <p className="text-sm font-semibold text-txt-main">
                No matching questions found
              </p>
              <p className="text-xs text-txt-secondary">
                Try searching with different terms or select &apos;All&apos; categories.
              </p>
            </div>
          ) : (
            <div className="bg-surface border border-border-default rounded-2xl overflow-hidden divide-y divide-border-subtle shadow-xs">
              {filteredFaqs.map((faq) => {
                const isExpanded = expandedFaqId === faq.id;
                return (
                  <div key={faq.id} className="transition-colors">
                    <button
                      type="button"
                      onClick={() =>
                        setExpandedFaqId(isExpanded ? null : faq.id)
                      }
                      className="w-full min-h-[56px] px-4 py-3.5 flex items-center justify-between gap-3 text-left hover:bg-subtle/60 active:bg-subtle transition-colors cursor-pointer touch-manipulation"
                    >
                      <span className="text-sm font-semibold text-txt-main">
                        {faq.question}
                      </span>
                      {isExpanded ? (
                        <ChevronDown
                          size={18}
                          className="text-primary shrink-0 transition-transform"
                        />
                      ) : (
                        <ChevronRight
                          size={18}
                          className="text-txt-muted shrink-0 transition-transform"
                        />
                      )}
                    </button>

                    {isExpanded && (
                      <div className="px-4 pb-4 pt-1 text-xs sm:text-sm text-txt-secondary leading-relaxed bg-subtle/30 border-t border-border-subtle animate-in fade-in duration-150">
                        <p>{faq.answer}</p>
                        {faq.videoUrl && (
                          <div className="mt-3">
                            <a
                              href={faq.videoUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 text-xs font-bold text-primary hover:underline"
                            >
                              <Play size={13} fill="currentColor" />
                              <span>Watch video tutorial</span>
                            </a>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </main>

      {/* Floating Action Buttons: Mail & WhatsApp (above BottomNav) */}
      <aside
        aria-label="Support contacts"
        className="fixed bottom-20 right-4 flex flex-col items-center gap-3 z-30"
      >
        {/* Floating Mail Button */}
        <a
          href="mailto:support@cashbook.app?subject=CashBook%20Support%20Request"
          title="Contact Support via Email"
          aria-label="Send email to support"
          className="relative w-12 h-12 rounded-full bg-surface border border-border-default text-txt-main shadow-lg hover:bg-subtle hover:scale-105 active:scale-95 flex items-center justify-center transition-all cursor-pointer touch-manipulation before:absolute before:-inset-2 before:content-['']"
        >
          <Mail size={20} className="text-txt-main" />
        </a>

        {/* Floating WhatsApp Button */}
        <a
          href="https://wa.me/8801700000000?text=Hello%20CashBook%20Support"
          target="_blank"
          rel="noopener noreferrer"
          title="Chat on WhatsApp"
          aria-label="Chat on WhatsApp"
          className="relative w-12 h-12 rounded-full bg-emerald-500 text-white shadow-lg hover:bg-emerald-600 hover:scale-105 active:scale-95 flex items-center justify-center transition-all cursor-pointer touch-manipulation before:absolute before:-inset-2 before:content-['']"
        >
          <MessageCircle size={22} className="fill-current" />
        </a>
      </aside>

      {/* Video Lightbox Modal */}
      {activeVideo && (
        <ResponsiveModal
          isOpen={Boolean(activeVideo)}
          onClose={() => setActiveVideo(null)}
          title={activeVideo.title}
          subtitle="Video Tutorial"
          maxWidthClassName="sm:max-w-xl"
        >
          <div className="flex flex-col gap-4">
            <div className="relative aspect-video w-full rounded-2xl overflow-hidden bg-black flex items-center justify-center">
              {activeVideo.youtubeId ? (
                <iframe
                  src={`https://www.youtube.com/embed/${activeVideo.youtubeId}?autoplay=1`}
                  title={activeVideo.title}
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                  className="w-full h-full border-0"
                />
              ) : (
                <div className="p-6 text-center text-white/80 text-xs">
                  Video link will be configured by admin.
                </div>
              )}
            </div>
            <p className="text-xs text-txt-secondary leading-relaxed">
              Need more help with {activeVideo.title}? Tap the WhatsApp or Email button on the bottom right to reach our support team directly.
            </p>
          </div>
        </ResponsiveModal>
      )}

      <BottomNav />
    </div>
  );
}
