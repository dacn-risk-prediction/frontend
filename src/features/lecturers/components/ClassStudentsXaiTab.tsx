import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import type { CourseAssessment, LecturerCurrentClassItem } from "@/types";
import { flexRender, type SortingState } from "@tanstack/react-table";
import {
  getCoreRowModel,
  getSortedRowModel,
  useLegacyTable,
  type LegacyColumnDef,
} from "@tanstack/react-table/legacy";
import {
  AlertTriangle,
  ArrowUpDown,
  MessageSquare,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  isHighRiskStudent,
  type ClassRiskFilter,
  type EnrichedStudentRow,
} from "../types/class-detail";

interface ClassStudentsXaiTabProps {
  classInfo: LecturerCurrentClassItem;
  courseAssessment?: CourseAssessment | null;
  filteredStudents: EnrichedStudentRow[];
  riskFilter: ClassRiskFilter;
  onRiskFilterChange: (filter: ClassRiskFilter) => void;
  searchQuery: string;
  onSearchChange: (value: string) => void;
  riskCounts: {
    all: number;
    high: number;
    medium: number;
    low: number;
  };
  isLoading: boolean;
  selectedStudentId?: string | null;
  onSelectStudent: (student: EnrichedStudentRow) => void;
}

export const ClassStudentsXaiTab = ({
  classInfo,
  courseAssessment,
  filteredStudents,
  riskFilter,
  onRiskFilterChange,
  searchQuery,
  onSearchChange,
  riskCounts,
  isLoading,
  selectedStudentId,
  onSelectStudent,
}: ClassStudentsXaiTabProps) => {
  const navigate = useNavigate();
  const [sorting, setSorting] = useState<SortingState>([
    { id: "fail_probability", desc: true },
  ]);

  const activeProcessColumns = useMemo(() => {
    const candidates = [
      {
        id: "giua_ky" as const,
        label: "Giữa kỳ",
        weight: courseAssessment?.giua_ky ?? null,
        warnLow: true,
      },
      {
        id: "lab" as const,
        label: "Lab",
        weight: courseAssessment?.lab ?? null,
        warnLow: false,
      },
      {
        id: "btl" as const,
        label: "BTL",
        weight: courseAssessment?.btl ?? null,
        warnLow: false,
      },
      {
        id: "quiz" as const,
        label: "Quiz",
        weight: courseAssessment?.quiz ?? null,
        warnLow: false,
      },
    ];

    const configured = candidates.filter(
      (c) => typeof c.weight === "number" && c.weight > 0,
    );
    if (configured.length > 0) {
      return configured.slice(0, 2);
    }
    return [candidates[0]];
  }, [courseAssessment]);

  const columns = useMemo<LegacyColumnDef<EnrichedStudentRow>[]>(
    () => [
      {
        accessorKey: "student_id",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-900"
          >
            <span>Sinh viên</span>
            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
          </button>
        ),
        cell: ({ row }) => (
          <div>
            <div className="font-mono font-bold leading-tight text-slate-900">
              {row.original.student_id}
            </div>
            <div className="max-w-44 truncate text-xs text-slate-600">
              {row.original.student_name}
            </div>
          </div>
        ),
      },
      {
        accessorKey: "retaken",
        header: "Loại",
        enableSorting: false,
        cell: ({ row }) =>
          row.original.retaken ? (
            <Badge
              variant="outline"
              className="border-amber-200 bg-amber-50 text-xs font-semibold text-amber-800"
            >
              Học lại
            </Badge>
          ) : (
            <span className="text-xs text-slate-500">Chính quy</span>
          ),
      },
      ...activeProcessColumns.map(
        (col): LegacyColumnDef<EnrichedStudentRow> => ({
          accessorKey: col.id,
          header: ({ column }) => (
            <button
              type="button"
              onClick={() =>
                column.toggleSorting(column.getIsSorted() === "asc")
              }
              className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-900"
            >
              <span>{col.label}</span>
              <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
            </button>
          ),
          cell: ({ row }) => {
            const val = row.original[col.id];
            return (
              <span
                className={cn(
                  "tabular-nums",
                  col.warnLow &&
                    val !== null &&
                    val < 4.0 &&
                    "font-bold text-rose-600",
                )}
              >
                {val !== null ? val : "—"}
              </span>
            );
          },
        }),
      ),
      {
        accessorKey: "fail_probability",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-900"
          >
            <span>Xác suất rớt (AI)</span>
            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
          </button>
        ),
        cell: ({ row }) => {
          const s = row.original;
          const isHigh = isHighRiskStudent(s);
          const isMedium = !isHigh && s.risk_level === "MEDIUM";
          return (
            <div className="w-32 space-y-1 tabular-nums">
              <div className="flex justify-between text-xs">
                <span
                  className={cn(
                    "font-bold",
                    isHigh
                      ? "text-rose-600"
                      : isMedium
                        ? "text-amber-600"
                        : "text-emerald-600",
                  )}
                >
                  {(s.fail_probability * 100).toFixed(1)}%
                </span>
              </div>
              <Progress
                value={s.fail_probability * 100}
                className={cn(
                  "h-1.5 bg-slate-100",
                  isHigh && "**:data-[slot=progress-indicator]:bg-rose-500",
                  isMedium && "**:data-[slot=progress-indicator]:bg-amber-500",
                  !isHigh &&
                    !isMedium &&
                    "**:data-[slot=progress-indicator]:bg-emerald-500",
                )}
              />
            </div>
          );
        },
      },
      {
        accessorKey: "risk_level",
        header: "Mức rủi ro",
        enableSorting: false,
        cell: ({ row }) => {
          const s = row.original;
          const isHigh = isHighRiskStudent(s);
          const isMedium = !isHigh && s.risk_level === "MEDIUM";
          if (isHigh) {
            return (
              <Badge
                variant="outline"
                className="border-rose-200 bg-rose-50 px-2 py-0 text-xs font-semibold text-rose-700"
              >
                Nguy cơ cao
              </Badge>
            );
          }
          if (isMedium) {
            return (
              <Badge
                variant="outline"
                className="border-amber-200 bg-amber-50 px-2 py-0 text-xs font-semibold text-amber-800"
              >
                Cần chú ý
              </Badge>
            );
          }
          return (
            <Badge
              variant="outline"
              className="border-emerald-200 bg-emerald-50 px-2 py-0 text-xs font-semibold text-emerald-700"
            >
              An toàn
            </Badge>
          );
        },
      },
      {
        accessorKey: "predicted_score10",
        header: ({ column }) => (
          <button
            type="button"
            onClick={() => column.toggleSorting(column.getIsSorted() === "asc")}
            className="inline-flex cursor-pointer items-center gap-1 hover:text-slate-900"
          >
            <span>Dự báo TK</span>
            <ArrowUpDown className="h-3 w-3" aria-hidden="true" />
          </button>
        ),
        cell: ({ row }) => (
          <div className="tabular-nums">
            <div className="font-bold text-slate-900">
              {row.original.predicted_score10.toFixed(1)}
            </div>
            <div className="text-xs font-medium text-slate-500">
              Xếp loại:{" "}
              <span className="font-bold text-blue-700">
                {row.original.predicted_letter_grade || "—"}
              </span>
            </div>
          </div>
        ),
      },
      {
        id: "actions",
        header: () => <div className="text-right">Thao tác</div>,
        enableSorting: false,
        cell: ({ row }) => {
          const student = row.original;
          return (
            <div className="flex items-center justify-end gap-1.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-7 cursor-pointer border-blue-200 px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                title="Mở ngăn kéo giải thích TreeSHAP"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectStudent(student);
                }}
              >
                <Sparkles
                  className="mr-1 h-3 w-3 text-amber-500"
                  aria-hidden="true"
                />
                <span>XAI</span>
              </Button>

              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-7 cursor-pointer px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100 hover:text-blue-700"
                title="Mở phiên cố vấn & can thiệp cho sinh viên này"
                onClick={(e) => {
                  e.stopPropagation();
                  navigate(
                    `/lecturer/alerts?student=${encodeURIComponent(student.student_id)}&course=${encodeURIComponent(classInfo.course_code)}`,
                  );
                }}
              >
                <MessageSquare
                  className="mr-1 h-3 w-3 text-slate-400"
                  aria-hidden="true"
                />
                <span>Cố vấn</span>
              </Button>
            </div>
          );
        },
      },
    ],
    [navigate, classInfo.course_code, onSelectStudent, activeProcessColumns],
  );

  const table = useLegacyTable({
    data: filteredStudents,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <Card className="border-slate-200 bg-white shadow-xs">
      <CardHeader className="border-b border-slate-100 pb-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          {/* Risk Filter Pills */}
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 tabular-nums">
            <button
              type="button"
              onClick={() => onRiskFilterChange("ALL")}
              className={cn(
                "cursor-pointer rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                riskFilter === "ALL"
                  ? "bg-white text-blue-700 shadow-2xs"
                  : "text-slate-600 hover:text-slate-900",
              )}
            >
              Tất cả ({riskCounts.all})
            </button>
            <button
              type="button"
              onClick={() => onRiskFilterChange("HIGH")}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                riskFilter === "HIGH"
                  ? "border border-rose-200 bg-rose-50 text-rose-700"
                  : "text-slate-600 hover:text-rose-700",
              )}
            >
              <ShieldAlert
                className="h-3.5 w-3.5 text-rose-600"
                aria-hidden="true"
              />
              <span>Nguy cơ cao ({riskCounts.high})</span>
            </button>
            <button
              type="button"
              onClick={() => onRiskFilterChange("MEDIUM")}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                riskFilter === "MEDIUM"
                  ? "border border-amber-200 bg-amber-50 text-amber-800"
                  : "text-slate-600 hover:text-amber-700",
              )}
            >
              <AlertTriangle
                className="h-3.5 w-3.5 text-amber-600"
                aria-hidden="true"
              />
              <span>Cần chú ý ({riskCounts.medium})</span>
            </button>
            <button
              type="button"
              onClick={() => onRiskFilterChange("LOW")}
              className={cn(
                "flex cursor-pointer items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors",
                riskFilter === "LOW"
                  ? "border border-emerald-200 bg-emerald-50 text-emerald-700"
                  : "text-slate-600 hover:text-emerald-700",
              )}
            >
              <ShieldCheck
                className="h-3.5 w-3.5 text-emerald-600"
                aria-hidden="true"
              />
              <span>An toàn ({riskCounts.low})</span>
            </button>
          </div>

          {/* Search Input */}
          <div className="relative w-full lg:w-72">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <Input
              placeholder="Tìm theo MSSV hoặc Tên sinh viên..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="h-8 bg-white pl-8 text-xs"
            />
          </div>
        </div>
      </CardHeader>

      <CardContent className="p-0">
        {isLoading ? (
          <div className="space-y-2 p-5">
            {[1, 2, 3, 4, 5].map((i) => (
              <Skeleton key={i} className="h-12 w-full rounded-lg bg-slate-100" />
            ))}
          </div>
        ) : filteredStudents.length === 0 ? (
          <div className="p-10 text-center text-xs text-slate-500">
            Không tìm thấy sinh viên nào phù hợp với bộ lọc hiện tại.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-slate-600">
                {table.getHeaderGroups().map((headerGroup) => (
                  <tr key={headerGroup.id}>
                    {headerGroup.headers.map((header) => (
                      <th key={header.id} className="px-4 py-3">
                        {header.isPlaceholder
                          ? null
                          : flexRender(
                              header.column.columnDef.header,
                              header.getContext(),
                            )}
                      </th>
                    ))}
                  </tr>
                ))}
              </thead>
              <tbody className="divide-y divide-slate-100">
                {table.getRowModel().rows.map((row) => {
                  const s = row.original;
                  const isHigh = isHighRiskStudent(s);
                  const isMedium = !isHigh && s.risk_level === "MEDIUM";
                  const isSelected = selectedStudentId === s.student_id;

                  return (
                    <tr
                      key={row.id}
                      onClick={() => onSelectStudent(s)}
                      className={cn(
                        "cursor-pointer transition-colors hover:bg-slate-50/90",
                        isHigh && "bg-rose-50/30",
                        isMedium && "bg-amber-50/20",
                        isSelected && "bg-sidebar-accent/70",
                      )}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td key={cell.id} className="px-4 py-3">
                          {flexRender(
                            cell.column.columnDef.cell,
                            cell.getContext(),
                          )}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </CardContent>
    </Card>
  );
};
