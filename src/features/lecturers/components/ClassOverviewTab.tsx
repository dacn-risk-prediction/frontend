import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import {
  filterAndSortClassRiskFactors,
  resolveFactorTitle,
  sanitizeShapDescription,
} from "@/lib/shap-features";
import { cn } from "@/lib/utils";
import type { ClassPrediction } from "@/types";
import {
  ArrowRight,
  BarChart3,
  Info,
  ShieldAlert,
  Sparkles,
} from "lucide-react";
import { useMemo } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GRADE_COLORS, GRADE_ORDER } from "../types/class-detail";

interface ClassOverviewTabProps {
  classPrediction: ClassPrediction | null | undefined;
  isLoadingPrediction: boolean;
  highRiskCount: number;
  totalStudents: number;
  onInspectRiskStudents: () => void;
}

export const ClassOverviewTab = ({
  classPrediction,
  isLoadingPrediction,
  highRiskCount,
  totalStudents,
  onInspectRiskStudents,
}: ClassOverviewTabProps) => {
  const gradeChartData = useMemo(() => {
    const dist = classPrediction?.analytics?.grade_distribution;
    if (!dist) return [];
    const orderedKeys = [
      ...GRADE_ORDER.filter((g) => dist[g] !== undefined),
      ...Object.keys(dist).filter((g) => !GRADE_ORDER.includes(g)),
    ];
    return orderedKeys.map((grade) => ({
      grade,
      count: dist[grade] ?? 0,
      fill: GRADE_COLORS[grade] ?? "#1488db",
    }));
  }, [classPrediction]);

  const topFactors = useMemo(
    () =>
      filterAndSortClassRiskFactors(
        classPrediction?.analytics?.top_class_risk_factors,
      ),
    [classPrediction?.analytics?.top_class_risk_factors],
  );

  if (isLoadingPrediction) {
    return (
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <Skeleton className="h-80 w-full rounded-xl bg-slate-100" />
        <Skeleton className="h-80 w-full rounded-xl bg-slate-100" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Left: Predicted Grade Distribution */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <BarChart3
                className="h-4.5 w-4.5 text-primary"
                aria-hidden="true"
              />
              <span>Phổ điểm dự báo toàn lớp</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Phân bố số lượng sinh viên theo thang điểm chữ dự kiến từ mô hình AI
            </CardDescription>
          </CardHeader>
          <CardContent className="pt-5">
            {gradeChartData.length > 0 ? (
              <div className="h-64 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={gradeChartData}
                    margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                    <XAxis
                      dataKey="grade"
                      tick={{ fontSize: 12, fill: "#475569" }}
                    />
                    <YAxis
                      allowDecimals={false}
                      tick={{ fontSize: 12, fill: "#475569" }}
                    />
                    <Tooltip
                      formatter={(value) => [
                        `${String(value)} sinh viên`,
                        "Số lượng",
                      ]}
                      contentStyle={{
                        fontSize: "12px",
                        borderRadius: "8px",
                        border: "1px solid #e2e8f0",
                      }}
                    />
                    <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                      {gradeChartData.map((entry) => (
                        <Cell key={entry.grade} fill={entry.fill} />
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 bg-slate-50/60 px-4 text-center">
                <BarChart3
                  className="mb-2 h-7 w-7 text-slate-300"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-700">
                  Chưa có dữ liệu phổ điểm dự báo
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Phổ điểm sẽ hiển thị khi mô hình AI hoàn tất dự báo cho lớp
                  học phần này.
                </p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Right: Top Class-Level Factors (Hairline-First divide-y) */}
        <Card className="border-slate-200 bg-white shadow-xs">
          <CardHeader className="border-b border-slate-100 pb-4">
            <CardTitle className="flex items-center gap-2 text-base font-bold text-slate-900">
              <Sparkles
                className="h-4.5 w-4.5 text-primary"
                aria-hidden="true"
              />
              <span>Yếu tố học tập tác động lớn nhất tới lớp</span>
            </CardTitle>
            <CardDescription className="text-xs text-slate-500">
              Những điểm chung ảnh hưởng mạnh nhất đến kết quả dự báo của cả
              nhóm lớp
            </CardDescription>
          </CardHeader>
          <CardContent className="p-0">
            {topFactors.length > 0 ? (
              <div className="divide-y divide-slate-100">
                {topFactors.slice(0, 5).map((factor, idx) => {
                  const cleanDesc = sanitizeShapDescription(
                    factor.description,
                    factor.feature,
                  );
                  const displayTitle = resolveFactorTitle(
                    factor.feature,
                    cleanDesc,
                  );
                  const isDecrease = factor.impact === "DECREASE_RISK";
                  return (
                    <div key={idx} className="space-y-1 px-5 py-3.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="font-semibold text-slate-900">
                          {displayTitle}
                        </span>
                        <Badge
                          variant="outline"
                          className={cn(
                            "px-2 py-0 text-xs font-semibold",
                            isDecrease
                              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                              : "border-rose-200 bg-rose-50 text-rose-700",
                          )}
                        >
                          {isDecrease ? "Giảm rủi ro" : "Tăng rủi ro"}
                        </Badge>
                      </div>
                      <p className="text-xs leading-relaxed text-slate-600">
                        {cleanDesc}
                      </p>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="flex h-64 flex-col items-center justify-center px-6 text-center">
                <Info
                  className="mb-2 h-7 w-7 text-slate-300"
                  aria-hidden="true"
                />
                <p className="text-sm font-semibold text-slate-700">
                  Chưa có phân tích yếu tố chung
                </p>
                <p className="mt-1 max-w-xs text-xs text-slate-500">
                  Các yếu tố tác động cấp lớp sẽ hiển thị khi dịch vụ AI trả về
                  kết quả phân tích.
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Action Shortcut Strip */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
              highRiskCount > 0
                ? "bg-rose-50 text-rose-600"
                : "bg-blue-50 text-primary",
            )}
          >
            <ShieldAlert className="h-4 w-4" aria-hidden="true" />
          </div>
          <div className="space-y-0.5">
            <p className="text-sm font-bold text-slate-900 tabular-nums">
              {highRiskCount > 0
                ? `Có ${highRiskCount} / ${totalStudents} sinh viên thuộc nhóm nguy cơ cao`
                : `Chưa ghi nhận sinh viên nguy cơ cao trong ${totalStudents} sinh viên`}
            </p>
            <p className="text-xs text-slate-500">
              {highRiskCount > 0
                ? "Chuyển sang danh sách sinh viên để xem lý do chi tiết từng trường hợp và gửi can thiệp sớm."
                : "Mở danh sách sinh viên để kiểm tra chi tiết dự báo từng em."}
            </p>
          </div>
        </div>

        <Button
          type="button"
          size="sm"
          onClick={onInspectRiskStudents}
          className="h-9 w-fit shrink-0 cursor-pointer gap-1.5 bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-brand-blue-hover"
        >
          <span>
            {highRiskCount > 0
              ? `Xem ${highRiskCount} sinh viên nguy cơ cao`
              : "Xem danh sách sinh viên"}
          </span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </Button>
      </div>
    </div>
  );
};
