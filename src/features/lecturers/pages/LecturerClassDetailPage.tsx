import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuthUser } from "@/features/auth";
import { formatSemesterLabel } from "@/hooks/use-active-semester";
import {
  AlertTriangle,
  ArrowLeft,
  BarChart3,
  FileSpreadsheet,
  Info,
  Sparkles,
  Users,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  useActiveSemester,
  useClassEnrollments,
  useClassPredictions,
  useCourseAssessment,
  useLecturerCurrentClasses,
} from "../api/lecturer-api";
import { ClassGradesTab } from "../components/ClassGradesTab";
import { ClassOverviewTab } from "../components/ClassOverviewTab";
import { ClassStudentsXaiTab } from "../components/ClassStudentsXaiTab";
import { StudentXaiSheet } from "../components/StudentXaiSheet";
import {
  buildEnrichedStudents,
  isHighRiskStudent,
  type ClassDetailTab,
  type ClassRiskFilter,
} from "../types/class-detail";

export const LecturerClassDetailPage = () => {
  const navigate = useNavigate();
  const { classId: rawClassId } = useParams<{ classId: string }>();
  const classId = rawClassId ? decodeURIComponent(rawClassId) : undefined;
  const [searchParams, setSearchParams] = useSearchParams();

  const tabParam = searchParams.get("tab");
  const activeTab: ClassDetailTab =
    tabParam === "students" || tabParam === "grades" ? tabParam : "overview";

  const handleTabChange = (nextTab: ClassDetailTab) => {
    setSearchParams((prev) => {
      const next = new URLSearchParams(prev);
      if (nextTab === "overview") next.delete("tab");
      else next.set("tab", nextTab);
      return next;
    });
  };

  const { data: user } = useAuthUser();
  const lecturerId = user?.user_code || user?.id;

  const {
    data: classes = [],
    isLoading: isLoadingClasses,
    isError: isClassesError,
  } = useLecturerCurrentClasses(lecturerId);
  const { data: activeSemester } = useActiveSemester();

  const classInfo = useMemo(
    () => classes.find((c) => c.class_id === classId) ?? null,
    [classes, classId],
  );

  const { data: roster = [], isLoading: isLoadingRoster } = useClassEnrollments(
    classInfo?.class_id,
  );
  const { data: classPrediction, isLoading: isLoadingPrediction } =
    useClassPredictions(classInfo?.class_id, true);
  const { data: courseAssessment } = useCourseAssessment(
    classInfo?.course_code,
  );

  // Tab 2 (Students & XAI) local filter state — strictly isolated from Tab 3 (Grades)
  const [riskFilter, setRiskFilter] = useState<ClassRiskFilter>("ALL");
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState<string | null>(
    null,
  );

  const enrichedStudents = useMemo(
    () => buildEnrichedStudents(roster, classPrediction),
    [roster, classPrediction],
  );

  const riskCounts = useMemo(() => {
    let high = 0;
    let medium = 0;
    let low = 0;
    for (const s of enrichedStudents) {
      if (isHighRiskStudent(s)) high += 1;
      else if (s.risk_level === "MEDIUM") medium += 1;
      else low += 1;
    }
    return {
      all: enrichedStudents.length,
      high,
      medium,
      low,
    };
  }, [enrichedStudents]);

  const filteredStudents = useMemo(() => {
    const q = studentSearch.trim().toLowerCase();
    return enrichedStudents.filter((student) => {
      const isHigh = isHighRiskStudent(student);
      const isMedium = !isHigh && student.risk_level === "MEDIUM";
      const isLow = !isHigh && student.risk_level === "LOW";

      if (riskFilter === "HIGH" && !isHigh) return false;
      if (riskFilter === "MEDIUM" && !isMedium) return false;
      if (riskFilter === "LOW" && !isLow) return false;

      if (q) {
        return (
          student.student_id.toLowerCase().includes(q) ||
          student.student_name.toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [enrichedStudents, riskFilter, studentSearch]);

  const selectedStudentIndex = useMemo(() => {
    if (!selectedStudentId) return -1;
    return filteredStudents.findIndex(
      (s) => s.student_id === selectedStudentId,
    );
  }, [filteredStudents, selectedStudentId]);

  const selectedStudent = useMemo(() => {
    if (!selectedStudentId) return null;
    if (selectedStudentIndex >= 0) {
      return filteredStudents[selectedStudentIndex];
    }
    return (
      enrichedStudents.find((s) => s.student_id === selectedStudentId) ?? null
    );
  }, [selectedStudentId, selectedStudentIndex, filteredStudents, enrichedStudents]);

  const totalStudents =
    classPrediction?.analytics?.total_students ??
    (enrichedStudents.length > 0
      ? enrichedStudents.length
      : (classInfo?.total_students ?? 0));
  const highCount = classPrediction?.analytics?.high_risk_count ?? riskCounts.high;
  const mediumCount =
    classPrediction?.analytics?.medium_risk_count ?? riskCounts.medium;
  const lowCount = classPrediction?.analytics?.low_risk_count ?? riskCounts.low;
  const highRatePct =
    classPrediction?.analytics?.high_risk_rate !== undefined
      ? classPrediction.analytics.high_risk_rate * 100
      : totalStudents > 0
        ? (highCount / totalStudents) * 100
        : 0;

  const avgScore10 = classPrediction?.analytics?.average_predicted_score10;
  const avgGpa4 = classPrediction?.analytics?.average_predicted_gpa4;

  const semesterDisplay = formatSemesterLabel(
    classInfo?.semester_code || activeSemester?.semester_code,
  );

  const showAiFallbackNotice =
    Boolean(classInfo) &&
    !isLoadingPrediction &&
    !classPrediction &&
    roster.length > 0;

  if (isLoadingClasses && !classInfo) {
    return (
      <div className="space-y-6 pb-10">
        <div className="space-y-2">
          <Skeleton className="h-8 w-36 rounded-lg bg-slate-100" />
          <Skeleton className="h-8 w-80 rounded-lg bg-slate-100" />
          <Skeleton className="h-4 w-56 bg-slate-100" />
        </div>
        <Skeleton className="h-24 w-full rounded-xl bg-slate-100" />
        <Skeleton className="h-9 w-96 rounded-lg bg-slate-100" />
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          <Skeleton className="h-80 w-full rounded-xl bg-slate-100" />
          <Skeleton className="h-80 w-full rounded-xl bg-slate-100" />
        </div>
      </div>
    );
  }

  if (isClassesError || !classInfo) {
    return (
      <div className="space-y-5 pb-10">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate("/lecturer/classes")}
          className="h-8 cursor-pointer gap-1.5 px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Danh sách lớp phụ trách</span>
        </Button>

        <Card className="border-slate-200 bg-white shadow-xs">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <AlertTriangle
              className="mb-3 h-8 w-8 text-amber-500"
              aria-hidden="true"
            />
            <h1 className="font-heading text-lg font-bold text-slate-900">
              Không tìm thấy lớp học phần
            </h1>
            <p className="mt-1 max-w-md text-xs leading-relaxed text-slate-500">
              {isClassesError
                ? "Không thể tải danh sách lớp từ máy chủ. Vui lòng thử lại."
                : `Mã lớp ${classId || "—"} không nằm trong danh sách lớp được phân công của bạn.`}
            </p>
            <Button
              type="button"
              size="sm"
              onClick={() => navigate("/lecturer/classes")}
              className="mt-5 h-9 cursor-pointer bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-brand-blue-hover"
            >
              Quay lại Danh sách lớp
            </Button>
          </CardContent>
        </Card>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-10">
      {/* 1. Page Header with Back Link */}
      <header className="space-y-3">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={() => navigate("/lecturer/classes")}
          className="h-8 -ml-2 cursor-pointer gap-1.5 px-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Danh sách lớp phụ trách</span>
        </Button>

        <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-slate-900 font-mono text-xs font-bold text-white">
                {classInfo.course_code}
              </Badge>
              <Badge
                variant="outline"
                className="border-blue-200 bg-sidebar-accent text-xs font-semibold text-sidebar-accent-foreground"
              >
                Nhóm {classInfo.class_group}
              </Badge>
              <Badge
                variant="outline"
                className="border-slate-200 bg-white text-xs text-slate-600 tabular-nums"
              >
                {classInfo.credits} TC
              </Badge>
              <span className="font-mono text-xs text-slate-500">
                {classInfo.class_id}
              </span>
            </div>

            <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
              {classInfo.course_name}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {classPrediction?.inference_time_ms !== undefined && (
              <Badge
                variant="outline"
                className="gap-1 border-emerald-200 bg-emerald-50 text-xs font-semibold text-emerald-700 tabular-nums"
              >
                <Sparkles className="h-3 w-3" aria-hidden="true" />
                <span>
                  AI {classPrediction.inference_time_ms.toFixed(1)} ms
                </span>
              </Badge>
            )}
            <Badge
              variant="outline"
              className="border-slate-200 bg-white px-3 py-1 text-xs font-semibold text-slate-700"
            >
              {semesterDisplay}
            </Badge>
          </div>
        </div>
      </header>

      {/* 2. Flat 1-Row KPI Summary Strip (Hairline-First per DESIGN.md) */}
      <section
        aria-label="Chỉ số tổng quan lớp học"
        className="grid grid-cols-2 divide-y divide-slate-200 rounded-xl border border-slate-200 bg-white shadow-xs md:grid-cols-5 md:divide-x md:divide-y-0"
      >
        <div className="p-4 tabular-nums">
          <p className="text-xs font-semibold text-slate-500">Tổng sĩ số</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-slate-900">
            {totalStudents}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Sinh viên đăng ký</p>
        </div>

        <div className="p-4 tabular-nums">
          <p className="text-xs font-semibold text-rose-700">Nguy cơ cao</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-rose-600">
            {highCount}
          </p>
          <p className="mt-0.5 text-xs font-medium text-rose-600">
            {highRatePct.toFixed(1)}% sĩ số lớp
          </p>
        </div>

        <div className="p-4 tabular-nums">
          <p className="text-xs font-semibold text-amber-800">Cần chú ý</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-amber-600">
            {mediumCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Cần củng cố thêm</p>
        </div>

        <div className="p-4 tabular-nums">
          <p className="text-xs font-semibold text-emerald-700">An toàn</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-emerald-600">
            {lowCount}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">Phong độ ổn định</p>
        </div>

        <div className="col-span-2 p-4 tabular-nums md:col-span-1">
          <p className="text-xs font-semibold text-blue-700">Dự báo TB lớp</p>
          <p className="mt-1 text-2xl font-extrabold tracking-tight text-blue-700">
            {avgScore10 !== undefined ? `${avgScore10.toFixed(1)}/10` : "—"}
          </p>
          <p className="mt-0.5 text-xs text-slate-500">
            {avgGpa4 !== undefined
              ? `GPA ~${avgGpa4.toFixed(2)}/4.00`
              : semesterDisplay}
          </p>
        </div>
      </section>

      {/* AI Offline Fallback Banner */}
      {showAiFallbackNotice && (
        <div
          role="status"
          className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-xs text-amber-900"
        >
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-amber-600"
            aria-hidden="true"
          />
          <span>
            Dịch vụ dự báo AI tạm thời chưa phản hồi. Hệ thống đang hiển thị
            phân loại tạm tính dựa trên điểm giữa kỳ và trạng thái học lại.
          </span>
        </div>
      )}

      {/* 3. 3-Tab Workspace (Default: Tab 1 — Tổng quan & Phân tích AI) */}
      <Tabs
        value={activeTab}
        onValueChange={(val) => {
          if (val === "overview" || val === "students" || val === "grades") {
            handleTabChange(val);
          }
        }}
        className="space-y-5"
      >
        <TabsList className="h-10 border border-slate-200 bg-slate-100/80 p-1">
          <TabsTrigger
            value="overview"
            className="cursor-pointer gap-1.5 px-3.5 text-xs font-semibold"
          >
            <BarChart3 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Tổng quan &amp; Phân tích AI</span>
          </TabsTrigger>
          <TabsTrigger
            value="students"
            className="cursor-pointer gap-1.5 px-3.5 text-xs font-semibold tabular-nums"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Sinh viên &amp; Rủi ro ({riskCounts.all})</span>
          </TabsTrigger>
          <TabsTrigger
            value="grades"
            className="cursor-pointer gap-1.5 px-3.5 text-xs font-semibold"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Bảng điểm &amp; Trọng số</span>
          </TabsTrigger>
        </TabsList>

        <TabsContent value="overview" className="mt-0">
          <ClassOverviewTab
            classPrediction={classPrediction}
            isLoadingPrediction={isLoadingPrediction}
            highRiskCount={highCount}
            totalStudents={totalStudents}
            onInspectRiskStudents={() => {
              setRiskFilter(highCount > 0 ? "HIGH" : "ALL");
              setStudentSearch("");
              handleTabChange("students");
            }}
          />
        </TabsContent>

        <TabsContent value="students" className="mt-0">
          <ClassStudentsXaiTab
            classInfo={classInfo}
            courseAssessment={courseAssessment}
            filteredStudents={filteredStudents}
            riskFilter={riskFilter}
            onRiskFilterChange={setRiskFilter}
            searchQuery={studentSearch}
            onSearchChange={setStudentSearch}
            riskCounts={riskCounts}
            isLoading={isLoadingRoster || isLoadingPrediction}
            selectedStudentId={selectedStudentId}
            onSelectStudent={(student) =>
              setSelectedStudentId(student.student_id)
            }
          />
        </TabsContent>

        <TabsContent value="grades" className="mt-0">
          <ClassGradesTab
            courseCode={classInfo.course_code}
            students={enrichedStudents}
            courseAssessment={courseAssessment}
            isLoading={isLoadingRoster}
          />
        </TabsContent>
      </Tabs>

      {/* Tier 3: Student XAI Drawer (Sheet) */}
      <StudentXaiSheet
        student={selectedStudent}
        classInfo={classInfo}
        courseAssessment={courseAssessment}
        currentIndex={selectedStudentIndex}
        totalCount={filteredStudents.length}
        onClose={() => setSelectedStudentId(null)}
        onPrev={() => {
          if (selectedStudentIndex > 0) {
            setSelectedStudentId(
              filteredStudents[selectedStudentIndex - 1].student_id,
            );
          }
        }}
        onNext={() => {
          if (
            selectedStudentIndex >= 0 &&
            selectedStudentIndex < filteredStudents.length - 1
          ) {
            setSelectedStudentId(
              filteredStudents[selectedStudentIndex + 1].student_id,
            );
          }
        }}
      />
    </div>
  );
};
