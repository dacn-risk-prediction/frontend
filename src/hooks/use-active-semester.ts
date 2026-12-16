import { useQuery } from "@tanstack/react-query";
import { apiClient } from "@/lib/api-client";
import { useAccessToken } from "@/lib/token-store";
import type { Semester } from "@/types";

export const ACTIVE_SEMESTER_QUERY_KEY = () =>
  ["semesters", "active"] as const;

/**
 * Fetch active semester configuration
 * GET /api/v1/semesters/active
 */
export const getActiveSemester = async (): Promise<Semester | null> => {
  try {
    const response = await apiClient.get<Semester>("/semesters/active");
    return response.data;
  } catch (error: unknown) {
    if (
      typeof error === "object" &&
      error !== null &&
      "response" in error &&
      (error as { response?: { status?: number } }).response?.status === 404
    ) {
      return null;
    }
    throw error;
  }
};

export const useActiveSemester = () => {
  const hasToken = Boolean(useAccessToken());
  return useQuery({
    queryKey: ACTIVE_SEMESTER_QUERY_KEY(),
    queryFn: getActiveSemester,
    enabled: hasToken,
    staleTime: 30 * 60 * 1000,
  });
};

export const DEFAULT_ACTIVE_SEMESTER_CODE = "S61";

function formatAcademicTermLabel(fullYearStart: number, termNum: string): string {
  const fullYearEnd = fullYearStart + 1;
  const termLabel =
    termNum === "1"
      ? "Học kỳ 1"
      : termNum === "2"
        ? "Học kỳ 2"
        : "Học kỳ hè";
  return `${termLabel} (${fullYearStart}–${fullYearEnd})`;
}

/**
 * Format active semester code for short UI badges and subtitles.
 */
export function formatSemesterLabel(semesterCode?: string | null): string {
  const code = semesterCode?.trim();
  if (!code) return "Học kỳ hiện hành";
  if (code.toUpperCase().startsWith("HK")) {
    return `Học kỳ ${code.slice(2)}`;
  }
  return `Học kỳ ${code}`;
}

/**
 * Parse sortable chronological rank from either SYT/SYYT (e.g. S01 -> 201, S61 -> 261)
 * or legacy HKYYT semester codes (e.g. HK261 -> 261).
 */
export function parseSemesterRank(code: string): number {
  const hkMatch = code.match(/^HK(\d{2})(\d)$/i);
  if (hkMatch) {
    return parseInt(hkMatch[1], 10) * 10 + parseInt(hkMatch[2], 10);
  }
  const sMatch = code.match(/^S(\d+)(\d)$/i);
  if (sMatch) {
    return (20 + parseInt(sMatch[1], 10)) * 10 + parseInt(sMatch[2], 10);
  }
  const numMatch = code.match(/\d+/);
  return numMatch ? parseInt(numMatch[0], 10) : 0;
}

/**
 * Format semester code into human-readable Vietnamese name with academic year range.
 */
export function formatSemesterName(code: string): string {
  const sMatch = code.match(/^S(\d+)(\d)$/i);
  if (sMatch) {
    const yearOffset = parseInt(sMatch[1], 10);
    return formatAcademicTermLabel(2020 + yearOffset, sMatch[2]);
  }
  const hkMatch = code.match(/^HK(\d{2})(\d)$/i);
  if (hkMatch) {
    const yearPrefix = parseInt(hkMatch[1], 10);
    const fullYearStart =
      yearPrefix >= 50 ? 1900 + yearPrefix : 2000 + yearPrefix;
    return formatAcademicTermLabel(fullYearStart, hkMatch[2]);
  }
  return `Học kỳ ${code}`;
}
