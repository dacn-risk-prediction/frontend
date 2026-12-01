import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CourseAssessment } from "@/types";
import { Search } from "lucide-react";
import { useMemo, useState } from "react";
import type { EnrichedStudentRow } from "../types/class-detail";

interface ClassGradesTabProps {
  courseCode: string;
  students: EnrichedStudentRow[];
  courseAssessment: CourseAssessment | null | undefined;
  isLoading: boolean;
}

export const ClassGradesTab = ({
  courseCode,
  students,
  courseAssessment,
  isLoading,
}: ClassGradesTabProps) => {
  const [gradeSearch, setGradeSearch] = useState("");

  const assessmentWeights = useMemo(() => {
    if (!courseAssessment) return [];
    const rawItems = [
      { key: "quiz", label: "Quiz", weight: courseAssessment.quiz },
      { key: "lab", label: "Lab", weight: courseAssessment.lab },
      { key: "btl", label: "BTL", weight: courseAssessment.btl },
      { key: "giua_ky", label: "Giữa kỳ", weight: courseAssessment.giua_ky },
      { key: "cuoi_ky", label: "Cuối kỳ", weight: courseAssessment.cuoi_ky },
    ];
    return rawItems
      .filter(
        (w): w is { key: string; label: string; weight: number } =>
          typeof w.weight === "number" && w.weight > 0,
      )
      .map((w) => ({
        ...w,
        percent:
          w.weight <= 1 ? Math.round(w.weight * 100) : Math.round(w.weight),
      }));
  }, [courseAssessment]);

  const filteredGradeStudents = useMemo(() => {
    const q = gradeSearch.trim().toLowerCase();
    if (!q) return students;
    return students.filter(
      (s) =>
        s.student_id.toLowerCase().includes(q) ||
        s.student_name.toLowerCase().includes(q),
    );
  }, [students, gradeSearch]);

  return (
    <div className="space-y-4">
      {/* Course Assessment Weights Strip */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardContent className="space-y-2.5 p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-bold text-slate-900">
              Trọng số đánh giá môn{" "}
              <span className="font-mono text-primary">{courseCode}</span>
            </p>
            {courseAssessment?.course_category && (
              <Badge
                variant="outline"
                className="border-slate-200 bg-slate-50 text-xs text-slate-700"
              >
                {courseAssessment.course_category}
              </Badge>
            )}
          </div>

          {assessmentWeights.length > 0 ? (
            <div className="flex flex-wrap gap-2 tabular-nums">
              {assessmentWeights.map((w) => (
                <div
                  key={w.key}
                  className="rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-1.5 text-xs"
                >
                  <span className="text-slate-600">{w.label}: </span>
                  <strong className="font-bold text-blue-700">
                    {w.percent}%
                  </strong>
                </div>
              ))}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Chưa cấu hình bảng trọng số chi tiết cho môn học này.
            </p>
          )}
        </CardContent>
      </Card>

      {/* Grade Roster Table Card */}
      <Card className="border-slate-200 bg-white shadow-xs">
        <CardHeader className="border-b border-slate-100 pb-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:w-72">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <Input
                placeholder="Tìm theo MSSV hoặc Tên sinh viên..."
                value={gradeSearch}
                onChange={(e) => setGradeSearch(e.target.value)}
                className="h-8 bg-white pl-8 text-xs"
              />
            </div>

            <span className="text-xs text-slate-500 tabular-nums">
              Hiển thị {filteredGradeStudents.length} / {students.length} sinh
              viên
            </span>
          </div>
        </CardHeader>

        <CardContent className="p-0">
          {isLoading ? (
            <div className="space-y-2 p-5">
              {[1, 2, 3, 4].map((i) => (
                <Skeleton
                  key={i}
                  className="h-11 w-full rounded-lg bg-slate-100"
                />
              ))}
            </div>
          ) : filteredGradeStudents.length === 0 ? (
            <div className="p-10 text-center text-xs text-slate-500">
              {students.length === 0
                ? "Chưa có sinh viên nào trong danh sách lớp."
                : "Không tìm thấy sinh viên phù hợp với từ khóa tìm kiếm."}
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                  <tr>
                    <th className="px-4 py-3">Sinh viên</th>
                    <th className="px-3 py-3">Loại</th>
                    <th className="px-3 py-3 text-center">Quiz</th>
                    <th className="px-3 py-3 text-center">Lab</th>
                    <th className="px-3 py-3 text-center">BTL</th>
                    <th className="px-3 py-3 text-center">Giữa kỳ</th>
                    <th className="px-3 py-3 text-center">Cuối kỳ</th>
                    <th className="px-4 py-3 text-center">Tổng kết / Chữ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 tabular-nums">
                  {filteredGradeStudents.map((student) => (
                    <tr
                      key={student.student_id}
                      className="transition-colors hover:bg-slate-50/80"
                    >
                      <td className="px-4 py-2.5">
                        <div className="font-mono font-bold text-slate-900">
                          {student.student_id}
                        </div>
                        <div className="text-xs text-slate-600">
                          {student.student_name}
                        </div>
                      </td>
                      <td className="px-3 py-2.5">
                        {student.retaken ? (
                          <Badge
                            variant="outline"
                            className="border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800"
                          >
                            Học lại
                          </Badge>
                        ) : (
                          <span className="text-slate-500">Chính quy</span>
                        )}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {student.quiz !== null ? student.quiz : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {student.lab !== null ? student.lab : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {student.btl !== null ? student.btl : "—"}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span
                          className={cn(
                            student.giua_ky !== null &&
                              student.giua_ky < 4.0 &&
                              "font-bold text-rose-600",
                          )}
                        >
                          {student.giua_ky !== null ? student.giua_ky : "—"}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        {student.cuoi_ky !== null ? student.cuoi_ky : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-center">
                        {student.final_score !== null ? (
                          <span className="font-bold text-slate-900">
                            {student.final_score.toFixed(1)}{" "}
                            {student.letter_grade
                              ? `(${student.letter_grade})`
                              : ""}
                          </span>
                        ) : (
                          <span className="text-slate-400">Chưa chốt</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
};
