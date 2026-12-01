import type {
  ClassPrediction,
  ClassStudentPrediction,
  Enrollment,
  RiskLevel,
  ShapFactorResponse,
} from "@/types";

export type ClassDetailTab = "overview" | "students" | "grades";
export type ClassRiskFilter = "ALL" | "HIGH" | "MEDIUM" | "LOW";

export interface EnrichedStudentRow {
  student_id: string;
  student_name: string;
  retaken: boolean;
  quiz: number | null;
  lab: number | null;
  btl: number | null;
  giua_ky: number | null;
  cuoi_ky: number | null;
  final_score: number | null;
  letter_grade: string | null;
  gpa_4: number | null;
  passed: boolean | null;
  fail_probability: number;
  predicted_course_fail: number;
  is_at_risk: boolean;
  risk_level: RiskLevel;
  predicted_score10: number;
  predicted_gpa4: number;
  predicted_letter_grade: string;
  top_shap_factors: ShapFactorResponse[];
  rawPrediction: ClassStudentPrediction | null;
}

export const GRADE_ORDER = ["A+", "A", "B+", "B", "C+", "C", "D+", "D", "F"];
export const GRADE_COLORS: Record<string, string> = {
  "A+": "#059669",
  A: "#10b981",
  "B+": "#2563eb",
  B: "#3b82f6",
  "C+": "#0284c7",
  C: "#0ea5e9",
  "D+": "#f59e0b",
  D: "#d97706",
  F: "#e11d48",
};

export function isHighRiskStudent(student: {
  risk_level: RiskLevel;
  is_at_risk: boolean;
}): boolean {
  return student.risk_level === "HIGH" || student.is_at_risk;
}

export function buildEnrichedStudents(
  roster: Enrollment[],
  classPrediction: ClassPrediction | null | undefined,
): EnrichedStudentRow[] {
  const rosterMap = new Map(roster.map((r) => [r.student_id, r]));

  if (classPrediction?.students && classPrediction.students.length > 0) {
    return classPrediction.students.map((pred) => {
      const enr = rosterMap.get(pred.student_id);
      return {
        student_id: pred.student_id,
        student_name: pred.student_name || `Sinh viên ${pred.student_id}`,
        retaken: enr?.retaken ?? false,
        quiz: enr?.quiz ?? pred.current_marks?.quiz ?? null,
        lab: enr?.lab ?? pred.current_marks?.lab ?? null,
        btl: enr?.btl ?? pred.current_marks?.btl ?? null,
        giua_ky: enr?.giua_ky ?? pred.current_marks?.giua_ky ?? null,
        cuoi_ky: enr?.cuoi_ky ?? pred.current_marks?.cuoi_ky ?? null,
        final_score: enr?.final_score ?? null,
        letter_grade: enr?.letter_grade ?? null,
        gpa_4: enr?.gpa_4 ?? null,
        passed: enr?.passed ?? null,
        fail_probability: pred.fail_probability,
        predicted_course_fail: pred.predicted_course_fail,
        is_at_risk: pred.is_at_risk,
        risk_level: pred.risk_level,
        predicted_score10: pred.predicted_score10,
        predicted_gpa4: pred.predicted_gpa4,
        predicted_letter_grade: pred.predicted_letter_grade,
        top_shap_factors: pred.top_shap_factors,
        rawPrediction: pred,
      };
    });
  }

  return roster.map((enr) => {
    const isHeuristicRisk =
      (enr.giua_ky !== null && enr.giua_ky < 4.0) || enr.retaken;
    return {
      student_id: enr.student_id,
      student_name: `Sinh viên ${enr.student_id}`,
      retaken: enr.retaken,
      quiz: enr.quiz,
      lab: enr.lab,
      btl: enr.btl,
      giua_ky: enr.giua_ky,
      cuoi_ky: enr.cuoi_ky,
      final_score: enr.final_score,
      letter_grade: enr.letter_grade,
      gpa_4: enr.gpa_4,
      passed: enr.passed,
      fail_probability: isHeuristicRisk ? 0.85 : 0.12,
      predicted_course_fail: isHeuristicRisk ? 1 : 0,
      is_at_risk: isHeuristicRisk,
      risk_level: isHeuristicRisk ? "HIGH" : "LOW",
      predicted_score10: enr.giua_ky ?? 6.5,
      predicted_gpa4: enr.gpa_4 ?? 2.8,
      predicted_letter_grade: isHeuristicRisk ? "D" : "B",
      top_shap_factors: [],
      rawPrediction: null,
    };
  });
}
