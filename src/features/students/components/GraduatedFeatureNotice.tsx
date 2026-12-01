import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ArrowRight, GraduationCap, Lock } from "lucide-react";
import type { ReactNode } from "react";
import { useNavigate } from "react-router-dom";

export interface GraduatedFeatureNoticeProps {
  featureName: string;
  description: string;
  graduateSemester?: string | null;
  cumulativeGpa?: number | null;
  passedCredits?: number | null;
  extraContent?: ReactNode;
}

/**
 * Shared flattened notice displayed on active-student-only pages when opened by a graduated student.
 */
export const GraduatedFeatureNotice = ({
  featureName,
  description,
  graduateSemester,
  cumulativeGpa,
  passedCredits,
  extraContent,
}: GraduatedFeatureNoticeProps) => {
  const navigate = useNavigate();
  const hasAcademicStats =
    cumulativeGpa !== null && cumulativeGpa !== undefined
      ? true
      : passedCredits !== null && passedCredits !== undefined;

  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardContent className="divide-y divide-slate-100 p-0">
        {/* Main Status Block */}
        <div className="space-y-4 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge
              variant="outline"
              className="gap-1.5 border-emerald-200 bg-emerald-50 px-2.5 py-0.5 text-xs font-semibold text-emerald-700"
            >
              <GraduationCap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                Đã tốt nghiệp
                {graduateSemester ? ` (${graduateSemester})` : ""}
              </span>
            </Badge>
            <Badge
              variant="outline"
              className="gap-1 border-slate-200 bg-slate-50 px-2.5 py-0.5 text-xs font-medium text-slate-600"
            >
              <Lock className="h-3 w-3" aria-hidden="true" />
              <span>Tính năng chỉ dành cho sinh viên đang học</span>
            </Badge>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-heading text-lg font-bold tracking-tight text-slate-900">
              Tính năng {featureName} không khả dụng
            </h2>
            <p className="max-w-[68ch] text-sm leading-relaxed text-slate-600">
              {description}
            </p>
          </div>

          {hasAcademicStats && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 rounded-lg border border-slate-200 bg-slate-50/70 px-4 py-2.5 text-xs text-slate-600 tabular-nums">
              {cumulativeGpa !== null && cumulativeGpa !== undefined && (
                <span>
                  CPA tốt nghiệp:{" "}
                  <strong className="font-bold text-slate-900">
                    {cumulativeGpa.toFixed(2)}
                  </strong>{" "}
                  / 4.00
                </span>
              )}
              {cumulativeGpa !== null &&
                cumulativeGpa !== undefined &&
                passedCredits !== null &&
                passedCredits !== undefined && (
                  <span className="text-slate-300" aria-hidden="true">
                    ·
                  </span>
                )}
              {passedCredits !== null && passedCredits !== undefined && (
                <span>
                  Tín chỉ tích lũy:{" "}
                  <strong className="font-bold text-slate-900">
                    {passedCredits} TC
                  </strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Optional contextual read-only details (e.g. Faculty Advising Office contacts) */}
        {extraContent && <div className="p-6">{extraContent}</div>}

        {/* Safe Navigation Actions */}
        <div className="flex flex-wrap items-center justify-between gap-3 bg-slate-50/50 px-6 py-4">
          <p className="text-xs text-slate-500">
            Bạn vẫn có thể tra cứu toàn bộ bảng điểm và khung chương trình đào
            tạo đã tích lũy.
          </p>
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              variant="outline"
              size="sm"
              onClick={() => navigate("/student/overview")}
              className="h-9 cursor-pointer border-slate-200 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50"
            >
              Về Tổng quan
            </Button>
            <Button
              size="sm"
              onClick={() => navigate("/student/record")}
              className="h-9 cursor-pointer gap-1.5 bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-brand-blue-hover"
            >
              <span>Xem Hồ sơ học tập</span>
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
};
