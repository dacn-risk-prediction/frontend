import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetClose,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import {
  extractFactorEvidence,
  filterAndSortShapFactors,
  getImpactStrengthLabel,
  resolveFactorTitle,
  sanitizeShapDescription,
} from "@/lib/shap-features";
import { cn } from "@/lib/utils";
import type {
  CourseAssessment,
  LecturerCurrentClassItem,
  ShapFactorResponse,
} from "@/types";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Layers,
  MessageSquare,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import {
  isHighRiskStudent,
  type EnrichedStudentRow,
} from "../types/class-detail";

interface StudentXaiSheetProps {
  student: EnrichedStudentRow | null;
  classInfo: LecturerCurrentClassItem;
  courseAssessment?: CourseAssessment | null;
  currentIndex: number;
  totalCount: number;
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
}

export const StudentXaiSheet = ({
  student,
  classInfo,
  courseAssessment,
  currentIndex,
  totalCount,
  onClose,
  onPrev,
  onNext,
}: StudentXaiSheetProps) => {
  const navigate = useNavigate();

  const isHigh = student ? isHighRiskStudent(student) : false;
  const isMedium = student ? !isHigh && student.risk_level === "MEDIUM" : false;

  const canGoPrev = currentIndex > 0;
  const canGoNext = currentIndex >= 0 && currentIndex < totalCount - 1;

  return (
    <Sheet
      open={Boolean(student)}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <SheetContent
        side="right"
        showCloseButton={false}
        className="w-full gap-0 border-l border-slate-200 bg-white p-0 sm:max-w-lg lg:max-w-xl"
      >
        {student && (
          <>
            {/* Header */}
            <SheetHeader className="border-b border-slate-200 bg-slate-900 px-6 py-4 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-sky-300">
                      {student.student_id}
                    </span>
                    <Badge
                      variant="outline"
                      className="border-slate-700 bg-slate-800 font-mono text-xs text-slate-200"
                    >
                      {classInfo.course_code} · Nhóm {classInfo.class_group}
                    </Badge>
                    {student.retaken && (
                      <Badge
                        variant="outline"
                        className="border-amber-400/40 bg-amber-500/20 text-xs font-semibold text-amber-200"
                      >
                        Học lại
                      </Badge>
                    )}
                  </div>

                  <SheetTitle className="mt-1 text-base font-bold text-white">
                    {student.student_name}
                  </SheetTitle>
                  <SheetDescription className="text-xs text-slate-300">
                    Giải thích nguyên nhân dự báo · {classInfo.course_name}
                  </SheetDescription>
                </div>

                <SheetClose
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon-sm"
                      aria-label="Đóng ngăn kéo"
                      className="shrink-0 cursor-pointer text-slate-300 hover:bg-slate-800 hover:text-white"
                    />
                  }
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </SheetClose>
              </div>

              {totalCount > 1 && (
                <div className="mt-3 flex items-center justify-between border-t border-slate-800 pt-2.5 text-xs text-slate-300 tabular-nums">
                  <span>
                    Sinh viên {currentIndex + 1} / {totalCount} trong danh sách
                    đang lọc
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canGoPrev}
                      onClick={onPrev}
                      className="h-7 cursor-pointer gap-1 px-2 text-xs text-slate-200 hover:bg-slate-800 hover:text-white disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Trước</span>
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={!canGoNext}
                      onClick={onNext}
                      className="h-7 cursor-pointer gap-1 px-2 text-xs text-slate-200 hover:bg-slate-800 hover:text-white disabled:opacity-40"
                    >
                      <span>Sau</span>
                      <ChevronRight
                        className="h-3.5 w-3.5"
                        aria-hidden="true"
                      />
                    </Button>
                  </div>
                </div>
              )}
            </SheetHeader>

            {/* Scrollable Body (Hairline-First divide-y) */}
            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto">
              {/* 1. Prediction KPI Strip */}
              <div className="grid grid-cols-3 divide-x divide-slate-100 bg-slate-50/70 tabular-nums">
                <div className="p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Xác suất rớt môn
                  </p>
                  <p
                    className={cn(
                      "mt-1 text-2xl font-extrabold tracking-tight",
                      isHigh
                        ? "text-rose-600"
                        : isMedium
                          ? "text-amber-600"
                          : "text-emerald-600",
                    )}
                  >
                    {(student.fail_probability * 100).toFixed(1)}%
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Điểm TK dự kiến
                  </p>
                  <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
                    {student.predicted_score10.toFixed(1)}
                    <span className="ml-0.5 text-xs font-medium text-slate-400">
                      /10
                    </span>
                  </p>
                </div>

                <div className="p-4">
                  <p className="text-xs font-semibold text-slate-500">
                    Xếp loại dự kiến
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="text-2xl font-extrabold tracking-tight text-blue-700">
                      {student.predicted_letter_grade || "—"}
                    </span>
                    <span className="text-xs font-medium text-slate-500">
                      ({student.predicted_gpa4.toFixed(1)} GPA)
                    </span>
                  </div>
                </div>
              </div>

              {/* 2. Recorded Component Marks (filtered to components in courseAssessment when configured) */}
              {(() => {
                const allComponents = [
                  {
                    key: "quiz" as const,
                    label: "Quiz",
                    value: student.quiz,
                    weight: courseAssessment?.quiz ?? null,
                    warnLow: false,
                  },
                  {
                    key: "lab" as const,
                    label: "Lab",
                    value: student.lab,
                    weight: courseAssessment?.lab ?? null,
                    warnLow: false,
                  },
                  {
                    key: "btl" as const,
                    label: "BTL",
                    value: student.btl,
                    weight: courseAssessment?.btl ?? null,
                    warnLow: false,
                  },
                  {
                    key: "giua_ky" as const,
                    label: "Giữa kỳ",
                    value: student.giua_ky,
                    weight: courseAssessment?.giua_ky ?? null,
                    warnLow: true,
                  },
                ];

                const hasConfiguredProcessWeights = allComponents.some(
                  (c) => typeof c.weight === "number" && c.weight > 0,
                );

                const visibleComponents = hasConfiguredProcessWeights
                  ? allComponents.filter(
                      (c) =>
                        (typeof c.weight === "number" && c.weight > 0) ||
                        c.value !== null,
                    )
                  : allComponents;

                if (visibleComponents.length === 0) return null;

                return (
                  <div className="space-y-2.5 p-6">
                    <p className="text-xs font-bold text-slate-900">
                      Điểm thành phần đã ghi nhận
                    </p>
                    <div
                      className={cn(
                        "grid divide-x divide-slate-200 rounded-lg border border-slate-200 bg-slate-50/60 text-center tabular-nums",
                        visibleComponents.length === 1 && "grid-cols-1",
                        visibleComponents.length === 2 && "grid-cols-2",
                        visibleComponents.length === 3 && "grid-cols-3",
                        visibleComponents.length >= 4 && "grid-cols-4",
                      )}
                    >
                      {visibleComponents.map((item) => (
                        <div key={item.key} className="px-2 py-2.5">
                          <p className="text-xs text-slate-500">{item.label}</p>
                          <p
                            className={cn(
                              "mt-0.5 text-sm font-bold text-slate-900",
                              item.warnLow &&
                                item.value !== null &&
                                item.value < 4.0 &&
                                "text-rose-600",
                            )}
                          >
                            {item.value !== null ? item.value : "—"}
                          </p>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })()}

              {/* 3. Human-Centered Explanation Factors */}
              <div className="space-y-3 p-6">
                <div className="flex items-center justify-between gap-2">
                  <p className="flex items-center gap-1.5 text-xs font-bold text-slate-900">
                    <Layers
                      className="h-4 w-4 text-primary"
                      aria-hidden="true"
                    />
                    <span>Các yếu tố ảnh hưởng chính</span>
                  </p>
                  <span className="text-xs text-slate-500">
                    Sắp xếp theo mức độ tác động
                  </span>
                </div>

                {(() => {
                  const orderedFactors = filterAndSortShapFactors(
                    student.top_shap_factors,
                    { prioritizeRisk: isHigh || isMedium },
                  );
                  if (orderedFactors.length === 0) {
                    return (
                      <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50/60 p-6 text-center text-xs text-slate-500">
                        Chưa có yếu tố phân tích cụ thể nào được trích xuất cho
                        sinh viên này.
                      </div>
                    );
                  }

                  const maxAbsValue = Math.max(
                    ...orderedFactors.map((f) => Math.abs(f.shap_value)),
                    0.01,
                  );

                  const studentMarks = {
                    quiz: student.quiz,
                    lab: student.lab,
                    btl: student.btl,
                    giua_ky: student.giua_ky,
                  };

                  return (
                    <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                      {orderedFactors.map(
                        (factor: ShapFactorResponse, idx: number) => {
                          const isPositive = factor.impact === "DECREASE_RISK";
                          const absValue = Math.abs(factor.shap_value);
                          const barPercent =
                            typeof factor.contribution_pct === "number" &&
                            Number.isFinite(factor.contribution_pct) &&
                            factor.contribution_pct > 0
                              ? Math.max(
                                  8,
                                  Math.min(
                                    100,
                                    Math.round(factor.contribution_pct),
                                  ),
                                )
                              : Math.max(
                                  8,
                                  Math.min(
                                    100,
                                    Math.round((absValue / maxAbsValue) * 100),
                                  ),
                                );
                          const cleanDescription = sanitizeShapDescription(
                            factor.description,
                            factor.feature,
                          );
                          const displayTitle = resolveFactorTitle(
                            factor.feature,
                            cleanDescription,
                            factor.label,
                          );
                          const evidence = extractFactorEvidence(
                            factor.feature,
                            cleanDescription,
                            studentMarks,
                            factor.evidence,
                          );
                          const strengthLabel = getImpactStrengthLabel(
                            absValue,
                            maxAbsValue,
                            factor.severity,
                          );

                          return (
                            <div key={idx} className="space-y-1.5 p-3.5">
                              <div className="flex items-start justify-between gap-2 text-xs">
                                <div className="flex min-w-0 flex-wrap items-center gap-1.5">
                                  <span className="font-semibold text-slate-900">
                                    {displayTitle}
                                  </span>
                                  {evidence && (
                                    <span className="rounded bg-slate-100 px-1.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                                      {evidence}
                                    </span>
                                  )}
                                </div>
                                <Badge
                                  variant="outline"
                                  className={cn(
                                    "shrink-0 px-2 py-0 text-xs font-semibold",
                                    isPositive
                                      ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                                      : "border-rose-200 bg-rose-50 text-rose-700",
                                  )}
                                >
                                  {isPositive
                                    ? "Giảm nguy cơ rớt"
                                    : "Tăng nguy cơ rớt"}
                                </Badge>
                              </div>

                              <p className="text-xs leading-relaxed text-slate-600">
                                {cleanDescription}
                              </p>

                              <div className="flex items-center gap-2.5 pt-0.5">
                                <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                                  <div
                                    className={cn(
                                      "h-full rounded-full transition-all",
                                      isPositive
                                        ? "bg-emerald-500"
                                        : "bg-rose-500",
                                    )}
                                    style={{ width: `${barPercent}%` }}
                                  />
                                </div>
                                <span className="shrink-0 text-xs font-medium text-slate-500">
                                  {strengthLabel}
                                </span>
                              </div>
                            </div>
                          );
                        },
                      )}
                    </div>
                  );
                })()}
              </div>
            </div>

            {/* Sticky Footer */}
            <SheetFooter className="flex-row items-center justify-between border-t border-slate-200 bg-slate-50 px-6 py-3.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={onClose}
                className="h-9 cursor-pointer border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Đóng
              </Button>

              <Button
                type="button"
                size="sm"
                onClick={() =>
                  navigate(
                    `/lecturer/alerts?student=${encodeURIComponent(student.student_id)}&course=${encodeURIComponent(classInfo.course_code)}`,
                  )
                }
                className="h-9 cursor-pointer gap-1.5 bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-brand-blue-hover"
              >
                <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Mở Cố vấn / Can thiệp</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </SheetFooter>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
};
