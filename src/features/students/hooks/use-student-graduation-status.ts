import { useAuthUser } from "@/features/auth";
import type { StudentAcademicSummary } from "@/types";
import { useMemo } from "react";
import { useStudentSummary } from "../api/student-api";

const DEGREE_TOTAL_CREDITS = 128;
const GRADUATED_TITLES = new Set([
  "graduated",
  "graduate",
  "alumni",
  "alumnus",
]);

export interface StudentGraduationStatus {
  studentId: string | undefined;
  isGraduated: boolean;
  isGraduationResolved: boolean;
  isLoading: boolean;
  isError: boolean;
  graduateSemester: string | null;
  cumulativeGpa: number | null;
  totalPassedCredits: number | null;
  summary: StudentAcademicSummary | undefined;
  refetch: () => Promise<unknown>;
}

/**
 * Single source of truth for student graduation status across student portal pages and layout.
 */
export function useStudentGraduationStatus(
  studentIdOverride?: string,
  options?: {
    contextIsGraduated?: boolean | null;
    extraPassedCredits?: number;
  },
): StudentGraduationStatus {
  const { data: user, isLoading: isLoadingUser } = useAuthUser();
  const resolvedStudentId = studentIdOverride ?? (user?.user_code || user?.id);

  const {
    data: summary,
    isLoading: isLoadingSummary,
    isError: isSummaryError,
    refetch,
  } = useStudentSummary(resolvedStudentId);

  const isGraduated = useMemo(() => {
    if (options?.contextIsGraduated === true) {
      return true;
    }

    if (typeof summary?.is_graduated === "boolean") {
      return summary.is_graduated;
    }

    const title = user?.title?.trim().toLowerCase();
    if (title && GRADUATED_TITLES.has(title)) {
      return true;
    }

    if (summary) {
      const totalCredits =
        (summary.total_passed_credits ?? 0) + (options?.extraPassedCredits ?? 0);
      if (totalCredits >= DEGREE_TOTAL_CREDITS) {
        return true;
      }
    }

    return false;
  }, [
    options?.contextIsGraduated,
    options?.extraPassedCredits,
    summary,
    user?.title,
  ]);

  const graduateSemester = useMemo(() => {
    const semesters = summary?.semester_gpas;
    if (!semesters || semesters.length === 0) return null;

    const completed = semesters.filter(
      (s) =>
        Number(s.passed_credits ?? 0) > 0 ||
        Number(s.semester_gpa ?? s.gpa ?? 0) > 0,
    );
    if (completed.length > 0) {
      return completed[completed.length - 1].semester_code;
    }
    return semesters[semesters.length - 1].semester_code;
  }, [summary]);

  const isGraduationResolved = Boolean(
    options?.contextIsGraduated === true ||
      (!isLoadingUser &&
        (!resolvedStudentId || summary !== undefined || isSummaryError)),
  );

  return {
    studentId: resolvedStudentId,
    isGraduated,
    isGraduationResolved,
    isLoading: isLoadingUser || isLoadingSummary,
    isError: isSummaryError,
    graduateSemester,
    cumulativeGpa:
      summary?.cumulative_gpa !== undefined ? summary.cumulative_gpa : null,
    totalPassedCredits:
      summary?.total_passed_credits !== undefined
        ? summary.total_passed_credits
        : null,
    summary,
    refetch,
  };
}
