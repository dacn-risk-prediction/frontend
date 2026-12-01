import type { ClassRiskFactor, ShapFactorResponse } from "@/types";

/**
 * Shared human-readable Vietnamese label formatter for ML/XAI feature names.
 */
export function formatFeatureName(rawFeature: string): {
  label: string;
  tip?: string;
} {
  const f = rawFeature.toLowerCase().trim();

  // Check syllabus weights BEFORE component score checks (e.g., weight_lab != lab score)
  if (f.startsWith("weight_") || f.includes("_weight")) {
    return {
      label: "Tỷ trọng đánh giá học phần",
      tip: "Cơ cấu phân bổ trọng số điểm của môn học",
    };
  }

  if (
    f.includes("cumulative_gpa") ||
    f.includes("gpa_tich_luy") ||
    f.includes("gpa_cum")
  ) {
    return {
      label: "Điểm trung bình tích lũy (GPA)",
      tip: "Nền tảng học lực tích lũy qua các học kỳ trước",
    };
  }
  if (f.includes("giua_ky") || f.includes("midterm") || f.includes("diem_gk")) {
    return {
      label: "Điểm thi giữa kỳ học phần",
      tip: "Điểm đánh giá giữa kỳ hiện tại trên lớp",
    };
  }
  if (
    f.includes("btl") ||
    f.includes("assignment") ||
    f.includes("bai_tap_lon") ||
    f.includes("do_an")
  ) {
    return {
      label: "Điểm bài tập lớn / Đồ án môn học",
      tip: "Mức độ hoàn thành bài tập thực hành nhóm",
    };
  }
  if (f.includes("lab") || f.includes("thuc_hanh")) {
    return {
      label: "Điểm thực hành thí nghiệm",
      tip: "Điểm hoàn thành các bài thí nghiệm bắt buộc",
    };
  }
  if (
    f.includes("quiz") ||
    f.includes("chuyen_can") ||
    f.includes("attendance")
  ) {
    return {
      label: "Điểm chuyên cần & Kiểm tra nhỏ",
      tip: "Tỷ lệ đi học và tham gia xây dựng bài",
    };
  }
  if (
    f.includes("passed_credits") ||
    f.includes("credits_ratio") ||
    f.includes("tin_chi_dat")
  ) {
    return {
      label: "Tỷ lệ tích lũy tín chỉ thành công",
      tip: "Tỷ lệ tín chỉ đậu so với tổng tín chỉ đăng ký",
    };
  }
  if (
    f.includes("failed_credits") ||
    f.includes("tin_chi_rot") ||
    f.includes("so_mon_rot") ||
    f.includes("prior_failed")
  ) {
    return {
      label: "Lịch sử nợ / rớt môn trước đây",
      tip: "Số lượng môn hoặc tín chỉ từng chưa đạt ở các kỳ trước",
    };
  }
  if (
    f.includes("course_difficulty") ||
    f.includes("difficulty") ||
    f.includes("do_kho")
  ) {
    return {
      label: "Độ khó học thuật của môn học",
      tip: "Khối lượng kiến thức và tỷ lệ chưa đạt lịch sử của môn",
    };
  }
  if (
    f.includes("prereq") ||
    f.includes("tien_quyet") ||
    f.includes("mon_tien_quyet") ||
    f.includes("related_")
  ) {
    return {
      label: "Nền tảng môn học tiên quyết",
      tip: "Kết quả học tập các môn làm nền tảng",
    };
  }
  if (f.includes("structure") || f.includes("cau_truc")) {
    return {
      label: "Cấu trúc học phần",
      tip: "Đặc thù cấu trúc đánh giá của môn học",
    };
  }
  if (f.startsWith("course_category") || f.includes("nhom_hoc_phan")) {
    return {
      label: "Nhóm học phần theo CTĐT",
      tip: "Phân loại nhóm môn học trong chương trình đào tạo",
    };
  }
  if (f === "retaken") {
    return {
      label: "Trạng thái học lại môn học",
      tip: "Học phần đang được sinh viên đăng ký học lại",
    };
  }
  if (
    f.includes("credit_load") ||
    f.includes("so_tin_chi_ky") ||
    f.includes("attempted_credits") ||
    f === "credits"
  ) {
    return {
      label: "Khối lượng tín chỉ học phần",
      tip: "Áp lực thời gian và khối lượng kiến thức môn học",
    };
  }
  if (f.includes("class_fail_rate") || f.includes("ty_le_rot_lop")) {
    return {
      label: "Tỷ lệ chưa đạt trung bình của lớp",
      tip: "Thống kê mức độ cạnh tranh điểm số của nhóm lớp",
    };
  }
  if (f.includes("lecturer") || f.includes("giang_vien")) {
    return {
      label: "Mức độ đánh giá của giảng viên",
      tip: "Tương quan đánh giá lịch sử của giảng viên phụ trách",
    };
  }
  if (f.includes("gpa_major") || f.includes("chuyen_nganh")) {
    return {
      label: "Điểm các môn chuyên ngành",
      tip: "Điểm trung bình các môn cốt lõi ngành học",
    };
  }
  if (f.includes("recommended_semester") || f.includes("ky_khuyen_nghi")) {
    return {
      label: "Học kỳ khuyến nghị theo CTĐT",
      tip: "Thời điểm bố trí môn học trong khung chương trình chuẩn",
    };
  }
  if (f.startsWith("course_code_") || f === "course_code") {
    return {
      label: "Đặc thù môn học",
      tip: "Tính chất và độ phân hóa điểm lịch sử của học phần này",
    };
  }
  if (f.startsWith("semester_code") || f === "semester") {
    return {
      label: "Bối cảnh học kỳ hiện tại",
      tip: "Ảnh hưởng chung của học kỳ đang theo học",
    };
  }
  if (f.startsWith("major_") || f === "major") {
    return {
      label: "Ngành đào tạo",
      tip: "Nhóm ngành học thuật của sinh viên",
    };
  }
  if (f.startsWith("cohort_") || f === "cohort") {
    return {
      label: "Khóa đào tạo",
      tip: "Chuẩn chương trình áp dụng theo khóa tuyển sinh",
    };
  }
  if (f.includes("cuoi_ky") || f.includes("final_exam")) {
    return {
      label: "Điểm thi cuối kỳ",
      tip: "Kết quả bài thi kết thúc học phần",
    };
  }
  if (f.includes("semester_gpa") || f.includes("recent_gpa")) {
    return {
      label: "GPA học kỳ gần nhất",
      tip: "Phong độ học tập ở các học kỳ liền kề",
    };
  }

  return { label: "Yếu tố học vụ bổ sung" };
}

/**
 * Identify low-signal technical/one-hot/static metadata features (e.g. course_code_CO1023, weight_lab)
 * that are not actionable for students or lecturers.
 */
export function isTechnicalShapFeature(rawFeature: string): boolean {
  const f = rawFeature.toLowerCase().trim();
  return (
    f.startsWith("course_code_") ||
    f === "course_code" ||
    f.startsWith("course_category") ||
    f.startsWith("weight_") ||
    f.includes("_weight") ||
    f.startsWith("semester_code") ||
    f === "semester" ||
    f.startsWith("major_") ||
    f === "major" ||
    f.startsWith("cohort_") ||
    f === "cohort" ||
    f.startsWith("lecturer_") ||
    f === "recommended_semester"
  );
}

/**
 * Filter out non-actionable technical features (keeping fallback if none remain)
 * and sort by impact magnitude descending (optionally prioritizing risk-increasing factors).
 */
export function filterAndSortShapFactors(
  factors: ShapFactorResponse[] | undefined | null,
  options?: { prioritizeRisk?: boolean },
): ShapFactorResponse[] {
  if (!factors || factors.length === 0) return [];

  const meaningful = factors.filter((f) => !isTechnicalShapFeature(f.feature));
  const pool = meaningful.length > 0 ? meaningful : factors;

  return [...pool].sort((a, b) => {
    if (options?.prioritizeRisk) {
      const aRisk = a.impact !== "DECREASE_RISK" ? 1 : 0;
      const bRisk = b.impact !== "DECREASE_RISK" ? 1 : 0;
      if (aRisk !== bRisk) return bRisk - aRisk;
    }
    return Math.abs(b.shap_value) - Math.abs(a.shap_value);
  });
}

/**
 * Filter out non-actionable technical features at the class analytics level
 * and sort by absolute mean impact descending.
 */
export function filterAndSortClassRiskFactors(
  factors: ClassRiskFactor[] | undefined | null,
): ClassRiskFactor[] {
  if (!factors || factors.length === 0) return [];
  const meaningful = factors.filter((f) => !isTechnicalShapFeature(f.feature));
  const pool = meaningful.length > 0 ? meaningful : factors;
  return [...pool].sort((a, b) => Math.abs(b.mean_shap) - Math.abs(a.mean_shap));
}

/**
 * Extract a concise, verifiable evidence chip (e.g. "3.4/10", "7 môn") for a factor.
 */
export function extractFactorEvidence(
  rawFeature: string,
  description?: string,
  currentMarks?: Record<string, number | null | undefined> | null,
): string | null {
  const f = rawFeature.toLowerCase().trim();

  if (currentMarks && !isTechnicalShapFeature(rawFeature)) {
    const key =
      f.includes("giua_ky") || f.includes("midterm") || f.includes("diem_gk")
        ? "giua_ky"
        : f.includes("btl") ||
            f.includes("assignment") ||
            f.includes("bai_tap_lon") ||
            f.includes("do_an")
          ? "btl"
          : f.includes("lab") || f.includes("thuc_hanh")
            ? "lab"
            : f.includes("quiz") ||
                f.includes("chuyen_can") ||
                f.includes("attendance")
              ? "quiz"
              : null;
    if (key && currentMarks[key] !== null && currentMarks[key] !== undefined) {
      return `${Number(currentMarks[key]).toFixed(1)}/10`;
    }
  }

  if (description) {
    const score10Match = description.match(/(\d+(?:[.,]\d+)?)\s*\/\s*10/);
    if (score10Match) {
      const parsed = Number(score10Match[1].replace(",", "."));
      if (!Number.isNaN(parsed)) {
        return `${parsed.toFixed(1)}/10`;
      }
    }

    const score4Match = description.match(/(\d+(?:[.,]\d+)?)\s*\/\s*4(?:\.0)?\b/);
    if (score4Match) {
      const parsed = Number(score4Match[1].replace(",", "."));
      if (!Number.isNaN(parsed)) {
        return `${parsed.toFixed(1)}/4.0`;
      }
    }

    const parenScoreMatch = description.match(/\((\d+(?:[.,]\d+)?)\)/);
    if (
      parenScoreMatch &&
      (f.includes("lab") ||
        f.includes("giua_ky") ||
        f.includes("btl") ||
        f.includes("quiz") ||
        f.includes("score"))
    ) {
      const parsed = Number(parenScoreMatch[1].replace(",", "."));
      if (!Number.isNaN(parsed) && parsed <= 10) {
        return `${parsed.toFixed(1)}/10`;
      }
    }

    // Avoid false match on "hệ 4 môn ..."
    const coursesMatch = description.match(/(?<!hệ\s)(\d+)\s*môn/i);
    if (coursesMatch) {
      return `${coursesMatch[1]} môn`;
    }

    const creditsMatch = description.match(/(\d+(?:[.,]\d+)?)\s*(?:TC|tín chỉ)/i);
    if (creditsMatch) {
      return `${creditsMatch[1]} TC`;
    }
  }

  if (f === "retaken") {
    return "Học lại";
  }

  return null;
}

/**
 * Translate raw impact magnitude into a plain Vietnamese strength label.
 */
export function getImpactStrengthLabel(
  absValue: number,
  maxAbsValue: number,
): string {
  const ratio = maxAbsValue > 0 ? absValue / maxAbsValue : 0;
  if (ratio >= 0.7 || absValue >= 0.8) return "Ảnh hưởng rất mạnh";
  if (ratio >= 0.4 || absValue >= 0.4) return "Ảnh hưởng mạnh";
  if (ratio >= 0.15 || absValue >= 0.15) return "Ảnh hưởng vừa";
  return "Ảnh hưởng nhẹ";
}

/**
 * Sanitize backend XAI descriptions so raw feature identifiers
 * (e.g., course_code_*, weight_*, "Đặc trưng ...") never leak to UI.
 */
export function sanitizeShapDescription(
  description: string | undefined,
  rawFeature: string,
): string {
  const featureInfo = formatFeatureName(rawFeature);
  if (!description || !description.trim()) {
    return featureInfo.tip ?? `${featureInfo.label} tác động đến dự báo.`;
  }

  const cleaned = description
    .replace(/course_code_[A-Za-z0-9_-]+/gi, "đặc thù môn học")
    .replace(/weight_[A-Za-z0-9_-]+/gi, "tỷ trọng đánh giá môn học")
    .replace(/recommended_semester/gi, "học kỳ khuyến nghị theo CTĐT")
    .replace(/\(khac\)/gi, "(khác)")
    .replace(/Đặc trưng\s+[a-zA-Z0-9_.-]+/g, featureInfo.label)
    .replace(/Đặc trưng\s*:?\s*/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (!cleaned) {
    return featureInfo.tip ?? `${featureInfo.label} tác động đến dự báo.`;
  }

  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}

/**
 * Resolve a clean display title that never contradicts the sanitized description
 * (e.g., if description talks about "cấu trúc học phần", avoid showing "Nền tảng môn học tiên quyết").
 */
export function resolveFactorTitle(
  rawFeature: string,
  description?: string,
): string {
  if (description) {
    const d = description.toLowerCase();
    if (d.includes("cấu trúc học phần") || d.includes("cấu trúc môn học")) {
      return "Cấu trúc đánh giá học phần";
    }
    if (d.includes("nhóm học phần")) {
      return "Nhóm học phần theo CTĐT";
    }
  }
  return formatFeatureName(rawFeature).label;
}
