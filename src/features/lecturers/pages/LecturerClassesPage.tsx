import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuthUser } from "@/features/auth";
import { formatSemesterLabel } from "@/hooks/use-active-semester";
import { cn } from "@/lib/utils";
import type { ClassPrediction } from "@/types";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Calendar,
  FileSpreadsheet,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { Navigate, useNavigate, useSearchParams } from "react-router-dom";
import {
  useActiveSemester,
  useAllClassesPredictions,
  useLecturerCurrentClasses,
} from "../api/lecturer-api";

export const LecturerClassesPage = () => {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const legacyClassId = searchParams.get("classId");

  const { data: user } = useAuthUser();
  const lecturerId = user?.user_code || user?.id;

  const {
    data: classes = [],
    isLoading,
    isError,
    refetch,
  } = useLecturerCurrentClasses(lecturerId);
  const { data: activeSemester } = useActiveSemester();

  // Lightweight batch summary (include_shap = false) for card risk indicators
  const classIds = useMemo(() => classes.map((c) => c.class_id), [classes]);
  const predictionQueries = useAllClassesPredictions(classIds, false);

  const predictionByClassId = useMemo(() => {
    const map = new Map<string, ClassPrediction>();
    for (const q of predictionQueries) {
      if (q.data) {
        map.set(q.data.class_id, q.data);
      }
    }
    return map;
  }, [predictionQueries]);

  const [searchQuery, setSearchQuery] = useState("");

  const filteredClasses = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    if (!q) return classes;
    return classes.filter(
      (c) =>
        c.course_code.toLowerCase().includes(q) ||
        c.course_name.toLowerCase().includes(q) ||
        c.class_group.toLowerCase().includes(q) ||
        c.class_id.toLowerCase().includes(q),
    );
  }, [classes, searchQuery]);

  // Backward-compatible redirect from ?classId=... to /lecturer/classes/:classId
  if (legacyClassId) {
    return (
      <Navigate
        to={`/lecturer/classes/${encodeURIComponent(legacyClassId)}`}
        replace
      />
    );
  }

  const semesterDisplay = formatSemesterLabel(activeSemester?.semester_code);

  return (
    <div className="space-y-6 pb-10">
      {/* 1. Page Header */}
      <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              Quản Lý Lớp Giảng Dạy
            </h1>
            <Badge className="bg-primary text-xs font-semibold text-primary-foreground tabular-nums">
              {classes.length} Nhóm lớp
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-600">
            Chọn lớp học phần để xem phân tích rủi ro AI (TreeSHAP), danh sách
            sinh viên và bảng điểm thành phần.
          </p>
        </div>

        <Badge
          variant="outline"
          className="w-fit border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700 shadow-2xs"
        >
          <span className="mr-1.5 h-2 w-2 rounded-full bg-emerald-500" />
          {semesterDisplay} · Đang diễn ra
        </Badge>
      </header>

      {/* 2. Search & Controls */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative max-w-sm flex-1">
          <Search
            className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
            aria-hidden="true"
          />
          <Input
            placeholder="Tìm theo mã môn, tên môn hoặc nhóm lớp..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="h-9 bg-white pl-9 text-xs"
          />
        </div>

        <div className="text-xs text-slate-500 tabular-nums">
          Hiển thị {filteredClasses.length} / {classes.length} lớp
        </div>
      </div>

      {/* 3. Loading Skeleton */}
      {isLoading && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {[1, 2, 3, 4].map((i) => (
            <Card key={i} className="border-slate-200 bg-white p-5 shadow-xs">
              <div className="space-y-3">
                <Skeleton className="h-6 w-1/3 bg-slate-100" />
                <Skeleton className="h-5 w-3/4 bg-slate-100" />
                <Skeleton className="h-4 w-1/2 bg-slate-100" />
                <div className="flex justify-between border-t border-slate-100 pt-4">
                  <Skeleton className="h-4 w-1/4 bg-slate-100" />
                  <Skeleton className="h-8 w-28 bg-slate-100" />
                </div>
              </div>
            </Card>
          ))}
        </div>
      )}

      {/* 4. Error State */}
      {!isLoading && isError && (
        <Card className="border-rose-200 bg-rose-50/70 p-6 text-center">
          <AlertTriangle
            className="mx-auto mb-2 h-8 w-8 text-rose-600"
            aria-hidden="true"
          />
          <h2 className="text-sm font-semibold text-rose-900">
            Không thể tải danh sách lớp giảng dạy
          </h2>
          <p className="mt-1 text-xs text-rose-700">
            Vui lòng kiểm tra kết nối máy chủ và thử lại.
          </p>
          <Button
            type="button"
            size="sm"
            variant="outline"
            onClick={() => void refetch()}
            className="mt-4 cursor-pointer border-rose-300 bg-white text-xs font-semibold text-rose-800 hover:bg-rose-100"
          >
            Thử lại
          </Button>
        </Card>
      )}

      {/* 5. Empty State */}
      {!isLoading && !isError && classes.length === 0 && (
        <Card className="border-slate-200 bg-white p-12 text-center shadow-xs">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-primary">
            <BookOpen className="h-6 w-6" aria-hidden="true" />
          </div>
          <h2 className="text-base font-semibold text-slate-900">
            Chưa có lớp giảng dạy nào
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-xs text-slate-500">
            Không tìm thấy nhóm lớp phân công cho giảng viên{" "}
            <span className="font-mono font-semibold">{lecturerId}</span> trong{" "}
            {semesterDisplay}.
          </p>
        </Card>
      )}

      {/* 6. Class Cards Grid */}
      {!isLoading && !isError && classes.length > 0 && (
        <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
          {filteredClasses.map((item) => {
            const pred = predictionByClassId.get(item.class_id);
            const highRiskCount = pred?.analytics?.high_risk_count;
            const avgScore10 = pred?.analytics?.average_predicted_score10;
            const detailPath = `/lecturer/classes/${encodeURIComponent(item.class_id)}`;

            return (
              <Card
                key={item.class_id}
                className="border-slate-200 bg-white shadow-xs transition-colors hover:border-blue-300"
              >
                <CardHeader className="pb-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className="bg-slate-900 font-mono text-xs font-bold text-white">
                          {item.course_code}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-blue-200 bg-sidebar-accent font-mono text-xs font-semibold text-sidebar-accent-foreground"
                        >
                          Nhóm {item.class_group}
                        </Badge>
                        <Badge
                          variant="outline"
                          className="border-slate-200 bg-slate-50 text-xs text-slate-600 tabular-nums"
                        >
                          {item.credits} Tín chỉ
                        </Badge>
                      </div>
                      <CardTitle className="mt-2 truncate text-base font-bold text-slate-900">
                        {item.course_name}
                      </CardTitle>
                      <CardDescription className="font-mono text-xs text-slate-500">
                        Mã lớp: {item.class_id}
                      </CardDescription>
                    </div>

                    <BookOpen
                      className="mt-1 h-4.5 w-4.5 shrink-0 text-primary"
                      aria-hidden="true"
                    />
                  </div>
                </CardHeader>

                <CardContent className="space-y-3 pt-1">
                  {/* Quick AI Risk Signal + Metadata */}
                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-3 text-xs tabular-nums">
                    <div className="flex items-center gap-1.5 font-medium text-slate-700">
                      <Users
                        className="h-4 w-4 text-slate-400"
                        aria-hidden="true"
                      />
                      <span className="font-bold text-slate-900">
                        {item.total_students}
                      </span>{" "}
                      sinh viên
                    </div>

                    <div className="flex items-center gap-2">
                      {highRiskCount !== undefined ? (
                        <Badge
                          variant="outline"
                          className={cn(
                            "gap-1 px-2 py-0 text-xs font-semibold",
                            highRiskCount > 0
                              ? "border-rose-200 bg-rose-50 text-rose-700"
                              : "border-emerald-200 bg-emerald-50 text-emerald-700",
                          )}
                        >
                          {highRiskCount > 0 ? (
                            <ShieldAlert
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          ) : (
                            <ShieldCheck
                              className="h-3 w-3"
                              aria-hidden="true"
                            />
                          )}
                          <span>
                            {highRiskCount > 0
                              ? `${highRiskCount} nguy cơ cao`
                              : "Chưa có nguy cơ cao"}
                          </span>
                        </Badge>
                      ) : null}

                      {avgScore10 !== undefined && (
                        <span className="font-semibold text-blue-700">
                          TB ~{avgScore10.toFixed(1)}/10
                        </span>
                      )}

                      {highRiskCount === undefined && (
                        <span className="flex items-center gap-1 text-slate-500">
                          <Calendar
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          <span>
                            {item.academic_year || "2026-2027"} · HK{" "}
                            {item.term ?? 1}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Card Actions */}
                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="h-8 cursor-pointer text-xs font-semibold text-slate-700 hover:bg-slate-50"
                      onClick={() => navigate(`${detailPath}?tab=grades`)}
                    >
                      <FileSpreadsheet
                        className="mr-1.5 h-3.5 w-3.5 text-primary"
                        aria-hidden="true"
                      />
                      <span>Bảng điểm</span>
                    </Button>
                    <Button
                      type="button"
                      size="sm"
                      className="h-8 cursor-pointer gap-1.5 bg-primary text-xs font-semibold text-primary-foreground hover:bg-brand-blue-hover"
                      onClick={() => navigate(detailPath)}
                    >
                      <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Mở chi tiết lớp</span>
                      <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                    </Button>
                  </div>
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
};
