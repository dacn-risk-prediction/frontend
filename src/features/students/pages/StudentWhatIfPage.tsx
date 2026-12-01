import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Progress } from "@/components/ui/progress";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Slider } from "@/components/ui/slider";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { useAuthUser } from "@/features/auth";
import { cn } from "@/lib/utils";
import type {
  StudentWhatIfRecommend,
  StudentWhatIfSimulation,
  WhatIfCompletedCourseItem,
  WhatIfFeasibilityStatus,
} from "@/types";
import { isAxiosError } from "axios";
import {
  AlertCircle,
  AlertTriangle,
  ArrowRight,
  BookmarkCheck,
  ChevronDown,
  ChevronUp,
  Info,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Search,
  SlidersHorizontal,
  Sparkles,
  X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  recommendStudentWhatIf,
  simulateStudentWhatIf,
  useStudentWhatIfContext,
} from "../api/student-api";
import { useStudentGraduationStatus } from "../hooks/use-student-graduation-status";
import { GraduatedFeatureNotice } from "../components/GraduatedFeatureNotice";

type WhatIfTabMode = "recommend" | "sandbox";
type EffortPreset = "ai" | "boost" | "custom";

const DEGREE_TARGETS = [
  { value: 2.0, shortLabel: "TB", fullLabel: "Trung bình", threshold: "≥ 2.0" },
  { value: 2.5, shortLabel: "Khá", fullLabel: "Khá", threshold: "≥ 2.5" },
  { value: 3.2, shortLabel: "Giỏi", fullLabel: "Giỏi", threshold: "≥ 3.2" },
  { value: 3.6, shortLabel: "Xuất sắc", fullLabel: "Xuất sắc", threshold: "≥ 3.6" },
] as const;

const MAX_PROGRAM_SEMESTERS = 8;
const GPA_MILESTONES = [1.0, 1.5, 2.0, 2.5, 3.0, 3.5, 4.0] as const;

function pickSmartDefaultTargetGpa(currentCpa: number): number {
  for (const t of DEGREE_TARGETS) {
    if (t.value > currentCpa) return t.value;
  }
  return 3.6;
}

function gpaToLetterLabel(gpa4: number): string {
  if (gpa4 >= 4.0) return "A";
  if (gpa4 >= 3.5) return "B+";
  if (gpa4 >= 3.0) return "B";
  if (gpa4 >= 2.5) return "C+";
  if (gpa4 >= 2.0) return "C";
  if (gpa4 >= 1.5) return "D+";
  if (gpa4 >= 1.0) return "D";
  return "F";
}

function getDegreeClassification(cpa: number): {
  label: string;
  badgeClass: string;
} {
  if (cpa >= 3.6) {
    return {
      label: "Bằng Xuất sắc",
      badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
    };
  }
  if (cpa >= 3.2) {
    return {
      label: "Bằng Giỏi",
      badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
    };
  }
  if (cpa >= 2.5) {
    return {
      label: "Bằng Khá",
      badgeClass: "border-sky-200 bg-sky-50 text-sky-700",
    };
  }
  if (cpa >= 2.0) {
    return {
      label: "Bằng Trung bình",
      badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
    };
  }
  return {
    label: "Chưa đạt chuẩn tốt nghiệp",
    badgeClass: "border-rose-200 bg-rose-50 text-rose-700",
  };
}

function getFeasibilityMeta(status: WhatIfFeasibilityStatus): {
  label: string;
  badgeClass: string;
} {
  switch (status) {
    case "HIGHLY_FEASIBLE":
      return {
        label: "Khả thi cao",
        badgeClass: "border-emerald-200 bg-emerald-50 text-emerald-700",
      };
    case "EFFORT_REQUIRED":
      return {
        label: "Cần nỗ lực",
        badgeClass: "border-blue-200 bg-blue-50 text-blue-700",
      };
    case "HIGH_RISK":
      return {
        label: "Rủi ro cao",
        badgeClass: "border-amber-200 bg-amber-50 text-amber-800",
      };
    case "MATHEMATICALLY_IMPOSSIBLE":
      return {
        label: "Chưa khả thi",
        badgeClass: "border-rose-200 bg-rose-50 text-rose-700",
      };
    default:
      return {
        label: "Đang đánh giá",
        badgeClass: "border-slate-200 bg-slate-100 text-slate-700",
      };
  }
}

function getDefaultTargetGpaForCourse(oldGpa4: number): number | null {
  const valid = GPA_MILESTONES.filter((m) => m > oldGpa4);
  if (valid.length === 0) return null;
  if (oldGpa4 < 3.5 && valid.includes(3.5)) return 3.5;
  return valid[valid.length - 1];
}

function getOneTapTargetOptions(oldGpa4: number): number[] {
  const valid = GPA_MILESTONES.filter((m) => m > oldGpa4);
  if (valid.length <= 4) return valid;
  // Keep top 4 common higher milestones (e.g. C+, B, B+, A)
  return valid.slice(-4);
}

function estimateCourseDirectGain(
  course: WhatIfCompletedCourseItem,
  newGpa4: number,
): number {
  const maxGap = 4.0 - course.old_gpa4;
  if (maxGap <= 0 || course.max_direct_cpa_gain <= 0) return 0;
  const chosenGap = Math.max(0, newGpa4 - course.old_gpa4);
  return (course.max_direct_cpa_gain * chosenGap) / maxGap;
}

function extractCapacityBand(simulation: StudentWhatIfSimulation | null): {
  low: number;
  mid: number;
  high: number;
} | null {
  const band = simulation?.ml_assessment?.predicted_term_gpa_4;
  if (!band) return null;
  const values = [band.q10, band.q50, band.q90];
  if (values.some((v) => typeof v !== "number" || !Number.isFinite(v))) {
    return null;
  }
  const low = Math.max(0, Math.min(4, Number(band.q10)));
  const mid = Math.max(0, Math.min(4, Number(band.q50)));
  const high = Math.max(low, Math.min(4, Number(band.q90)));
  return { low, mid, high };
}

interface SavedScenarioSnapshot {
  targetDegreeGpa: number;
  remainingSemesters: number;
  selectedImprovements: Record<string, number>;
  expectedRemainingGpa: number | null;
  effortPreset: EffortPreset;
  simulation: StudentWhatIfSimulation;
}

export const StudentWhatIfPage = () => {
  const navigate = useNavigate();
  const { data: user } = useAuthUser();
  const studentId = user?.user_code || user?.id;

  const {
    isGraduated: isGraduatedFromSummary,
    isGraduationResolved: isSummaryGraduationResolved,
    isLoading: isLoadingGraduation,
    graduateSemester,
    cumulativeGpa,
    totalPassedCredits,
  } = useStudentGraduationStatus(studentId);

  const {
    data: context,
    isLoading: isLoadingContext,
    isError: isContextError,
    error: contextError,
    refetch: refetchContext,
  } = useStudentWhatIfContext(studentId, {
    enabled: isSummaryGraduationResolved && !isGraduatedFromSummary,
  });

  const isGraduated = isGraduatedFromSummary || context?.is_graduated === true;
  const isCheckingEligibility =
    (!isSummaryGraduationResolved && isLoadingGraduation) ||
    (!isGraduatedFromSummary && isLoadingContext);

  // Shared 2-tab mode & goal state
  const [activeTab, setActiveTab] = useState<WhatIfTabMode>("recommend");
  const [customTargetGpa, setCustomTargetGpa] = useState<number | null>(null);
  const [customSemesters, setCustomSemesters] = useState<number | null>(null);

  // Tab 1: "Gợi ý cho tôi" state
  const [recommendData, setRecommendData] =
    useState<StudentWhatIfRecommend | null>(null);
  const [isRecommending, setIsRecommending] = useState(false);
  const [recommendError, setRecommendError] = useState<string | null>(null);
  const [showRecommendSpillover, setShowRecommendSpillover] = useState(false);
  const [showRecommendDetails, setShowRecommendDetails] = useState(false);

  // Tab 2: "Tự thử nghiệm" state
  const [selectedImprovements, setSelectedImprovements] = useState<
    Record<string, number>
  >({});
  const [effortPreset, setEffortPreset] = useState<EffortPreset>("ai");
  const [customEffortGpa, setCustomEffortGpa] = useState<number | null>(null);
  const [courseSearch, setCourseSearch] = useState("");
  const [showMoreCourses, setShowMoreCourses] = useState(false);
  const [showSandboxDetails, setShowSandboxDetails] = useState(false);

  const [sandboxSimulation, setSandboxSimulation] =
    useState<StudentWhatIfSimulation | null>(null);
  const [isSimulating, setIsSimulating] = useState(false);
  const [simulationError, setSimulationError] = useState<string | null>(null);
  const [savedScenarioA, setSavedScenarioA] =
    useState<SavedScenarioSnapshot | null>(null);

  const recommendAbortRef = useRef<AbortController | null>(null);
  const simulateAbortRef = useRef<AbortController | null>(null);
  const skipNextSandboxSimulateRef = useRef(false);
  // Signature of last sandbox params simulated so switching tabs re-syncs cleanly when needed
  const lastSimulatedKeyRef = useRef<string>("");

  const smartDefaultGpa = useMemo(
    () => pickSmartDefaultTargetGpa(context?.current_cpa ?? 0),
    [context?.current_cpa],
  );

  const maxRealisticSemesters = useMemo(() => {
    const remainingCredits = context?.remaining_new_credits ?? 60;
    if (remainingCredits <= 0) return 1;
    return Math.min(
      MAX_PROGRAM_SEMESTERS,
      Math.max(2, Math.ceil(remainingCredits / 10)),
    );
  }, [context?.remaining_new_credits]);

  const minRealisticSemesters = useMemo(() => {
    const remainingCredits = context?.remaining_new_credits ?? 0;
    if (remainingCredits <= 0) return 1;
    // Assume max realistic course load is ~24 TC/semester so 41 TC requires >= 2 semesters.
    return Math.min(
      maxRealisticSemesters,
      Math.max(1, Math.ceil(remainingCredits / 24)),
    );
  }, [context?.remaining_new_credits, maxRealisticSemesters]);

  const semesterOptions = useMemo(
    () =>
      Array.from(
        { length: maxRealisticSemesters - minRealisticSemesters + 1 },
        (_, i) => minRealisticSemesters + i,
      ),
    [minRealisticSemesters, maxRealisticSemesters],
  );

  const defaultSemesters = useMemo(() => {
    const remainingCredits = context?.remaining_new_credits ?? 0;
    const backendEst = context?.estimated_remaining_semesters ?? 4;

    if (remainingCredits > 0) {
      const creditBasedEst = Math.min(
        maxRealisticSemesters,
        Math.max(minRealisticSemesters, Math.ceil(remainingCredits / 16)),
      );
      if (
        backendEst >= minRealisticSemesters &&
        backendEst <= maxRealisticSemesters &&
        remainingCredits / backendEst >= 10
      ) {
        return backendEst;
      }
      return creditBasedEst;
    }

    return Math.min(
      maxRealisticSemesters,
      Math.max(minRealisticSemesters, backendEst),
    );
  }, [
    context?.remaining_new_credits,
    context?.estimated_remaining_semesters,
    minRealisticSemesters,
    maxRealisticSemesters,
  ]);

  const targetDegreeGpa = customTargetGpa ?? smartDefaultGpa;
  const remainingSemesters = Math.min(
    maxRealisticSemesters,
    Math.max(minRealisticSemesters, customSemesters ?? defaultSemesters),
  );

  const targetMeta = useMemo(
    () =>
      DEGREE_TARGETS.find((t) => t.value === targetDegreeGpa) ??
      DEGREE_TARGETS[1],
    [targetDegreeGpa],
  );

  const baselineBand = useMemo(
    () => extractCapacityBand(context?.baseline_simulation ?? null),
    [context?.baseline_simulation],
  );

  const boostGpaValue = useMemo(() => {
    const baseMid = baselineBand?.mid ?? 2.8;
    const bumped = Math.min(4.0, Math.max(1.5, baseMid + 0.3));
    return Number((Math.round(bumped * 20) / 20).toFixed(2));
  }, [baselineBand?.mid]);

  const expectedRemainingGpa = useMemo(() => {
    if (effortPreset === "ai") return null;
    if (effortPreset === "boost") return boostGpaValue;
    return customEffortGpa ?? baselineBand?.mid ?? 2.8;
  }, [effortPreset, boostGpaValue, customEffortGpa, baselineBand?.mid]);

  const completedCoursesByCode = useMemo(() => {
    const map = new Map<string, WhatIfCompletedCourseItem>();
    for (const c of context?.completed_courses ?? []) {
      map.set(c.course_code, c);
    }
    return map;
  }, [context?.completed_courses]);

  const selectedCoursesList = useMemo(() => {
    return Object.entries(selectedImprovements)
      .map(([code, newGpa]) => {
        const course = completedCoursesByCode.get(code);
        return course ? { course, newGpa4: newGpa } : null;
      })
      .filter(
        (
          item,
        ): item is { course: WhatIfCompletedCourseItem; newGpa4: number } =>
          item !== null,
      );
  }, [selectedImprovements, completedCoursesByCode]);

  const selectedImprovementsPayload = useMemo(
    () =>
      selectedCoursesList.map((item) => ({
        course_code: item.course.course_code,
        new_gpa4: item.newGpa4,
      })),
    [selectedCoursesList],
  );

  // Split unselected courses cleanly into Top 5 recommended retakes vs More drawer
  const unselectedCourses = useMemo(
    () =>
      (context?.completed_courses ?? []).filter(
        (c) => selectedImprovements[c.course_code] === undefined,
      ),
    [context?.completed_courses, selectedImprovements],
  );

  const topSuggestedRetakes = useMemo(
    () => unselectedCourses.filter((c) => c.is_improvable).slice(0, 5),
    [unselectedCourses],
  );

  const moreUnselectedCourses = useMemo(() => {
    const topCodes = new Set(topSuggestedRetakes.map((c) => c.course_code));
    return unselectedCourses.filter(
      (c) => !topCodes.has(c.course_code) && c.old_gpa4 < 4.0,
    );
  }, [unselectedCourses, topSuggestedRetakes]);

  const filteredMoreCourses = useMemo(() => {
    const q = courseSearch.trim().toLowerCase();
    if (!q) return moreUnselectedCourses;
    return moreUnselectedCourses.filter(
      (c) =>
        c.course_code.toLowerCase().includes(q) ||
        (c.course_name?.toLowerCase().includes(q) ?? false) ||
        (c.block_name_vi?.toLowerCase().includes(q) ?? false),
    );
  }, [moreUnselectedCourses, courseSearch]);

  // Tab 1 API fetch: POST /predictions/student/what-if/recommend
  const runRecommend = useCallback(
    async (goal: number, semesters: number) => {
      if (!studentId || !context?.is_eligible || isGraduated) return;

      recommendAbortRef.current?.abort();
      const controller = new AbortController();
      recommendAbortRef.current = controller;

      setIsRecommending(true);
      setRecommendError(null);

      try {
        const result = await recommendStudentWhatIf(
          {
            student_id: studentId,
            target_degree_gpa: goal,
            remaining_semesters: semesters,
            desired_max_remaining_gpa: null,
            assumed_retake_target_gpa4: 3.5,
            include_all_completed: false,
          },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          setRecommendData(result);
        }
      } catch (err: unknown) {
        if (
          controller.signal.aborted ||
          (isAxiosError(err) && err.code === "ERR_CANCELED")
        ) {
          return;
        }
        const status = isAxiosError(err) ? err.response?.status : undefined;
        setRecommendError(
          status === 503
            ? "Dịch vụ gợi ý lộ trình tạm thời bận (503). Vui lòng thử lại."
            : "Không thể tải gợi ý lộ trình tốt nghiệp. Vui lòng thử lại.",
        );
      } finally {
        if (recommendAbortRef.current === controller) {
          setIsRecommending(false);
        }
      }
    },
    [studentId, context?.is_eligible, isGraduated],
  );

  // Auto-run Recommend when Tab 1 is active and goal/semesters change (250ms debounce)
  useEffect(() => {
    if (isGraduated || !context?.is_eligible || activeTab !== "recommend") return;

    const timer = window.setTimeout(() => {
      void runRecommend(targetDegreeGpa, remainingSemesters);
    }, 250);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    isGraduated,
    context?.is_eligible,
    activeTab,
    targetDegreeGpa,
    remainingSemesters,
    runRecommend,
  ]);

  // Tab 2 API fetch: POST /predictions/student/what-if
  const runSandboxSimulate = useCallback(
    async (params: {
      goal: number;
      semesters: number;
      improvements: Array<{ course_code: string; new_gpa4: number }>;
      expectedGpa: number | null;
      paramKey: string;
    }) => {
      if (!studentId || !context?.is_eligible || isGraduated) return;

      simulateAbortRef.current?.abort();
      const controller = new AbortController();
      simulateAbortRef.current = controller;

      setIsSimulating(true);
      setSimulationError(null);

      try {
        const result = await simulateStudentWhatIf(
          {
            student_id: studentId,
            target_degree_gpa: params.goal,
            remaining_semesters: params.semesters,
            course_improvements: params.improvements,
            expected_remaining_gpa: params.expectedGpa,
          },
          controller.signal,
        );
        if (!controller.signal.aborted) {
          lastSimulatedKeyRef.current = params.paramKey;
          setSandboxSimulation(result);
        }
      } catch (err: unknown) {
        if (
          controller.signal.aborted ||
          (isAxiosError(err) && err.code === "ERR_CANCELED")
        ) {
          return;
        }
        const status = isAxiosError(err) ? err.response?.status : undefined;
        setSimulationError(
          status === 503
            ? "Dịch vụ mô phỏng hiện tạm thời bận (503). Vui lòng thử lại."
            : "Không thể cập nhật kết quả mô phỏng. Vui lòng thử lại.",
        );
      } finally {
        if (simulateAbortRef.current === controller) {
          setIsSimulating(false);
        }
      }
    },
    [studentId, context?.is_eligible, isGraduated],
  );

  const sandboxParamKey = useMemo(
    () =>
      JSON.stringify({
        goal: targetDegreeGpa,
        semesters: remainingSemesters,
        improvements: selectedImprovementsPayload,
        expectedGpa: expectedRemainingGpa,
      }),
    [
      targetDegreeGpa,
      remainingSemesters,
      selectedImprovementsPayload,
      expectedRemainingGpa,
    ],
  );

  // Auto-simulate when in Tab 2 and params differ from last simulated state (300ms debounce)
  useEffect(() => {
    if (isGraduated || !context?.is_eligible || activeTab !== "sandbox") return;

    if (skipNextSandboxSimulateRef.current) {
      skipNextSandboxSimulateRef.current = false;
      lastSimulatedKeyRef.current = sandboxParamKey;
      return;
    }

    if (lastSimulatedKeyRef.current === sandboxParamKey) {
      return;
    }

    const timer = window.setTimeout(() => {
      void runSandboxSimulate({
        goal: targetDegreeGpa,
        semesters: remainingSemesters,
        improvements: selectedImprovementsPayload,
        expectedGpa: expectedRemainingGpa,
        paramKey: sandboxParamKey,
      });
    }, 300);

    return () => {
      window.clearTimeout(timer);
    };
  }, [
    isGraduated,
    context?.is_eligible,
    activeTab,
    sandboxParamKey,
    targetDegreeGpa,
    remainingSemesters,
    selectedImprovementsPayload,
    expectedRemainingGpa,
    runSandboxSimulate,
  ]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      recommendAbortRef.current?.abort();
      simulateAbortRef.current?.abort();
    };
  }, []);

  // Copy recommended plan into Tab 2 without triggering duplicate POST /what-if
  const handleCustomizeRecommendedPlan = () => {
    if (!recommendData) {
      setActiveTab("sandbox");
      return;
    }
    const nextMap: Record<string, number> = {};
    for (const item of recommendData.selected_courses) {
      nextMap[item.course_code] = item.new_gpa4;
    }
    skipNextSandboxSimulateRef.current = true;
    setSelectedImprovements(nextMap);
    setEffortPreset("ai");
    setCustomEffortGpa(null);
    setSandboxSimulation(recommendData.simulation);
    setSimulationError(null);
    setActiveTab("sandbox");
  };

  const handleAddCourse = (course: WhatIfCompletedCourseItem) => {
    const defaultTarget = getDefaultTargetGpaForCourse(course.old_gpa4);
    if (defaultTarget === null) return;
    setSelectedImprovements((prev) => ({
      ...prev,
      [course.course_code]: defaultTarget,
    }));
  };

  const handleRemoveCourse = (courseCode: string) => {
    setSelectedImprovements((prev) => {
      const next = { ...prev };
      delete next[courseCode];
      return next;
    });
  };

  const handleSetCourseTarget = (courseCode: string, gpa4: number) => {
    setSelectedImprovements((prev) => ({
      ...prev,
      [courseCode]: gpa4,
    }));
  };

  const handleResetSandbox = () => {
    simulateAbortRef.current?.abort();
    lastSimulatedKeyRef.current = "";
    setSelectedImprovements({});
    setEffortPreset("ai");
    setCustomEffortGpa(null);
    setCourseSearch("");
    setSimulationError(null);
  };

  const isSandboxDirty =
    selectedCoursesList.length > 0 || effortPreset !== "ai";

  const activeSandboxSim =
    sandboxSimulation ?? context?.baseline_simulation ?? null;

  const handleSaveScenarioA = () => {
    if (!activeSandboxSim) return;
    setSavedScenarioA({
      targetDegreeGpa,
      remainingSemesters,
      selectedImprovements: { ...selectedImprovements },
      expectedRemainingGpa,
      effortPreset,
      simulation: activeSandboxSim,
    });
  };

  const handleRestoreScenarioA = () => {
    if (!savedScenarioA) return;
    simulateAbortRef.current?.abort();
    skipNextSandboxSimulateRef.current = true;
    setCustomTargetGpa(savedScenarioA.targetDegreeGpa);
    setCustomSemesters(savedScenarioA.remainingSemesters);
    setSelectedImprovements({ ...savedScenarioA.selectedImprovements });
    setEffortPreset(savedScenarioA.effortPreset);
    setCustomEffortGpa(savedScenarioA.expectedRemainingGpa);
    setSandboxSimulation(savedScenarioA.simulation);
    setSimulationError(null);
  };

  const contextErrorStatus = isAxiosError(contextError)
    ? contextError.response?.status
    : undefined;

  // Shared helper to render the collapsible capacity band + 5% retake bar cleanly
  const renderCapacityAndRegulationDetails = (
    sim: StudentWhatIfSimulation,
    goalGpa: number,
  ) => {
    const band = extractCapacityBand(sim);
    const retakePct = sim.retake_ratio * 100;

    return (
      <div className="space-y-4 rounded-xl border border-slate-200 bg-slate-50/50 p-4 text-xs tabular-nums">
        {/* Capacity Band */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-slate-600">
            <div className="flex items-center gap-1.5">
              <span className="font-semibold text-slate-700">
                Vùng năng lực dự kiến
              </span>
              <Tooltip>
                <TooltipTrigger
                  render={
                    <button
                      type="button"
                      aria-label="Giải thích khoảng dự báo năng lực"
                      className="inline-flex cursor-pointer items-center text-slate-400 hover:text-slate-700"
                    />
                  }
                >
                  <Info className="h-3.5 w-3.5" aria-hidden="true" />
                </TooltipTrigger>
                <TooltipContent className="max-w-xs">
                  Dải xanh biểu diễn khoảng điểm GPA mỗi kỳ bạn có khả năng đạt
                  được từ mức thận trọng đến mức tích cực, ước lượng dựa trên
                  lịch sử học tập cá nhân.
                </TooltipContent>
              </Tooltip>
            </div>
            {band && (
              <span className="font-semibold text-slate-800">
                {band.low.toFixed(2)} – {band.high.toFixed(2)}
              </span>
            )}
          </div>

          <div className="relative h-3 w-full rounded-full bg-slate-200/80">
            {band && (
              <>
                <div
                  style={{
                    left: `${(band.low / 4) * 100}%`,
                    width: `${Math.max(2, ((band.high - band.low) / 4) * 100)}%`,
                  }}
                  className="absolute inset-y-0.5 rounded-full bg-emerald-200"
                />
                <div
                  title={`Năng lực trung bình dự kiến: ${band.mid.toFixed(2)}`}
                  style={{ left: `${(band.mid / 4) * 100}%` }}
                  className="absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-emerald-700 ring-1 ring-white"
                />
              </>
            )}
            <div
              title={`Mốc cần đạt: ${sim.required_gpa_remaining.toFixed(2)}`}
              style={{
                left: `${Math.min(
                  100,
                  Math.max(0, (sim.required_gpa_remaining / 4) * 100),
                )}%`,
              }}
              className="absolute top-1/2 size-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-blue-600 ring-2 ring-white"
            />
          </div>

          <div className="flex items-center justify-between text-slate-500">
            <span>0.0</span>
            <div className="flex flex-wrap items-center justify-center gap-3">
              {band && (
                <span className="inline-flex items-center gap-1">
                  <span className="h-2 w-2 rounded-full bg-emerald-600" />
                  <span>Năng lực ({band.mid.toFixed(2)})</span>
                </span>
              )}
              <span className="inline-flex items-center gap-1 font-semibold text-blue-700">
                <span className="h-2 w-2 rounded-full bg-blue-600" />
                <span>Mốc cần ({sim.required_gpa_remaining.toFixed(2)})</span>
              </span>
            </div>
            <span>4.0</span>
          </div>
        </div>

        {/* 5% Retake Regulation */}
        <div className="space-y-1.5 border-t border-slate-200/80 pt-3">
          <div className="flex items-center justify-between gap-2">
            <span className="font-semibold text-slate-700">
              Hạn mức tín chỉ học lại (tối đa 5.0%):
            </span>
            <span
              className={cn(
                "font-bold",
                sim.exceeds_retake_cap ? "text-rose-700" : "text-slate-900",
              )}
            >
              {retakePct.toFixed(1)}% / 5.0%{" "}
              <span className="font-normal text-slate-500">
                ({sim.total_retake_credits} TC)
              </span>
            </span>
          </div>
          <Progress
            value={Math.min(100, (retakePct / 5) * 100)}
            className={cn(
              "h-1.5 bg-slate-200",
              sim.exceeds_retake_cap
                ? "**:data-[slot=progress-indicator]:bg-rose-500"
                : "**:data-[slot=progress-indicator]:bg-blue-600",
            )}
          />
          {sim.exceeds_retake_cap && goalGpa >= 3.2 && (
            <p className="text-rose-700">
              Vượt ngưỡng 5% nên bằng Giỏi/Xuất sắc sẽ bị hạ 1 bậc theo quy chế.
            </p>
          )}
        </div>
      </div>
    );
  };

  // Shared helper for regulation warning banner (rendered ONLY when violated)
  const renderRegulationWarning = (
    sim: StudentWhatIfSimulation,
    goalGpa: number,
  ) => {
    const showRetakeWarn = sim.exceeds_retake_cap && goalGpa >= 3.2;
    if (!sim.exceeds_credit_cap && !showRetakeWarn) return null;

    return (
      <div className="space-y-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
        {sim.exceeds_credit_cap && (
          <p className="flex items-start gap-2">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600"
              aria-hidden="true"
            />
            <span>
              Tải học dự kiến vượt ngưỡng khuyến nghị 20 TC/kỳ — bạn có thể
              tăng số học kỳ để giảm áp lực.
            </span>
          </p>
        )}
        {showRetakeWarn && (
          <p className="flex items-start gap-2 text-rose-800">
            <AlertTriangle
              className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-600"
              aria-hidden="true"
            />
            <span>
              Cảnh báo quy chế 5%: Tín chỉ học lại vượt quá 5% tổng tín chỉ
              toàn khóa — bằng Giỏi/Xuất sắc sẽ bị hạ 1 bậc khi xét tốt nghiệp.
            </span>
          </p>
        )}
      </div>
    );
  };

  const recommendSim = recommendData?.simulation ?? null;

  return (
    <TooltipProvider>
      <div className="space-y-5 pb-12">
        {/* Clean 2-Line Header */}
        <header className="space-y-1.5">
          <h1 className="font-heading text-2xl font-bold tracking-tight text-slate-900 sm:text-3xl">
            Lộ trình Tốt nghiệp
          </h1>
          {isCheckingEligibility ? (
            <Skeleton className="h-4 w-72 bg-slate-100" />
          ) : isGraduated ? (
            <p className="text-sm text-slate-600 tabular-nums">
              {(cumulativeGpa !== null || context?.current_cpa !== undefined) && (
                <>
                  CPA tốt nghiệp:{" "}
                  <strong className="font-bold text-slate-900">
                    {(cumulativeGpa ?? context?.current_cpa ?? 0).toFixed(2)}
                  </strong>{" "}
                  ·{" "}
                </>
              )}
              {(totalPassedCredits !== null ||
                context?.total_passed_credits !== undefined) && (
                <>
                  Đã tích lũy{" "}
                  <strong className="font-semibold text-slate-900">
                    {totalPassedCredits ?? context?.total_passed_credits ?? 0} TC
                  </strong>{" "}
                  ·{" "}
                </>
              )}
              Đã tốt nghiệp{graduateSemester ? ` (${graduateSemester})` : ""}
            </p>
          ) : context && context.is_eligible ? (
            <p className="text-sm text-slate-600 tabular-nums">
              CPA hiện tại:{" "}
              <strong className="font-bold text-slate-900">
                {context.current_cpa.toFixed(2)}
              </strong>{" "}
              · Đã tích lũy{" "}
              <strong className="font-semibold text-slate-900">
                {context.total_passed_credits}/{context.curriculum_total_credits}{" "}
                TC
              </strong>{" "}
              · Còn{" "}
              <strong className="font-semibold text-slate-900">
                {context.remaining_new_credits} TC
              </strong>{" "}
              mới
            </p>
          ) : (
            <p className="text-sm text-slate-600">
              Lập kế hoạch đạt mục tiêu CPA tích lũy và cân đối khối lượng học
              tập các kỳ tới.
            </p>
          )}
        </header>

        {/* Loading State */}
        {isCheckingEligibility ? (
          <div className="space-y-5">
            <Skeleton className="h-9 w-64 rounded-lg bg-slate-100" />
            <div className="space-y-4">
              <Skeleton className="h-14 w-full rounded-xl bg-slate-100" />
              <Skeleton className="h-72 w-full rounded-xl bg-slate-100" />
            </div>
          </div>
        ) : isGraduated ? (
          /* Graduated Notice */
          <GraduatedFeatureNotice
            featureName="Lộ trình Tốt nghiệp"
            description="Bạn đã hoàn thành chương trình đào tạo và đủ điều kiện tốt nghiệp. Tính năng gợi ý lộ trình đạt mục tiêu CPA và mô phỏng học cải thiện không còn khả dụng."
            graduateSemester={graduateSemester}
            cumulativeGpa={cumulativeGpa ?? context?.current_cpa ?? null}
            passedCredits={
              totalPassedCredits ?? context?.total_passed_credits ?? null
            }
          />
        ) : isContextError ? (
          /* Error State */
          <Card className="border-rose-200 bg-rose-50/70 shadow-xs">
            <CardContent className="flex flex-col items-start justify-between gap-4 py-6 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3">
                <AlertCircle
                  className="mt-0.5 h-5 w-5 shrink-0 text-rose-600"
                  aria-hidden="true"
                />
                <div className="space-y-1">
                  <p className="text-sm font-bold text-rose-950">
                    Không thể tải dữ liệu lộ trình tốt nghiệp
                  </p>
                  <p className="text-xs text-rose-800">
                    {contextErrorStatus === 503
                      ? "Dịch vụ phân tích lộ trình tạm thời bận (503). Vui lòng thử lại sau."
                      : "Đã xảy ra lỗi khi kết nối tới máy chủ. Vui lòng thử tải lại."}
                  </p>
                </div>
              </div>
              <Button
                variant="outline"
                size="sm"
                onClick={() => void refetchContext()}
                className="h-9 shrink-0 cursor-pointer gap-1.5 border-rose-200 bg-white text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử lại</span>
              </Button>
            </CardContent>
          </Card>
        ) : context && !context.is_eligible ? (
          /* Ineligible Empty State */
          <Card className="border-slate-200 bg-white shadow-xs">
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-slate-600">
                <Info className="h-5 w-5" aria-hidden="true" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">
                Chưa thể khởi tạo lộ trình tốt nghiệp
              </h2>
              <p className="mt-1.5 max-w-md text-sm leading-relaxed text-slate-600">
                {context.ineligible_reason ||
                  "Tài khoản hiện chưa đủ dữ liệu điểm tích lũy để lập giả lập tốt nghiệp."}
              </p>
              <Button
                onClick={() => navigate("/student/simulation")}
                className="mt-5 h-9 cursor-pointer gap-1.5 bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
              >
                <span>Về Dự báo học kỳ hiện tại</span>
                <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
              </Button>
            </CardContent>
          </Card>
        ) : context ? (
          /* 2-Tab Workflow */
          <Tabs
            value={activeTab}
            onValueChange={(val) => {
              if (val === "recommend" || val === "sandbox") {
                setActiveTab(val);
              }
            }}
            className="space-y-5"
          >
            <TabsList className="h-9 border border-slate-200 bg-slate-100/80 p-1">
              <TabsTrigger
                value="recommend"
                className="cursor-pointer gap-1.5 px-3.5 text-xs font-semibold data-active:bg-white data-active:text-blue-700"
              >
                <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Gợi ý cho tôi</span>
              </TabsTrigger>
              <TabsTrigger
                value="sandbox"
                className="cursor-pointer gap-1.5 px-3.5 text-xs font-semibold data-active:bg-white data-active:text-blue-700"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Tự thử nghiệm</span>
              </TabsTrigger>
            </TabsList>

            {/* ===================================================== */}
            {/* TAB 1: "Gợi ý cho tôi" (1-col centered max-w-3xl)     */}
            {/* ===================================================== */}
            <TabsContent value="recommend">
              <div className="space-y-4">
                {/* Natural-Language Target Bar */}
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-5 py-3.5 shadow-xs">
                  <div className="flex flex-wrap items-center gap-2 text-sm text-slate-700">
                    <span>Tôi muốn tốt nghiệp loại</span>
                    <Select
                      value={String(targetDegreeGpa)}
                      onValueChange={(val) => {
                        if (val) setCustomTargetGpa(Number(val));
                      }}
                    >
                      <SelectTrigger
                        size="sm"
                        aria-label="Chọn loại bằng tốt nghiệp mong muốn"
                        className="h-8 w-auto min-w-36 cursor-pointer bg-white text-xs font-bold text-blue-700 tabular-nums"
                      >
                        <SelectValue>
                          {`${targetMeta.fullLabel} (${targetMeta.threshold})`}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent align="start">
                        {DEGREE_TARGETS.map((item) => (
                          <SelectItem
                            key={item.value}
                            value={String(item.value)}
                            className="text-xs font-medium tabular-nums"
                          >
                            {item.fullLabel} ({item.threshold})
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span>trong</span>
                    <Select
                      value={String(remainingSemesters)}
                      onValueChange={(val) => {
                        if (val) setCustomSemesters(Number(val));
                      }}
                    >
                      <SelectTrigger
                        size="sm"
                        aria-label="Chọn số kỳ còn lại"
                        className="h-8 w-22 cursor-pointer bg-white text-xs font-bold text-blue-700 tabular-nums"
                      >
                        <SelectValue>{`${remainingSemesters} kỳ`}</SelectValue>
                      </SelectTrigger>
                      <SelectContent align="start">
                        {semesterOptions.map((sem) => (
                          <SelectItem
                            key={sem}
                            value={String(sem)}
                            className="text-xs font-medium tabular-nums"
                          >
                            {sem} kỳ
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    <span>tới</span>
                  </div>

                  {isRecommending && (
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
                      <Loader2
                        className="h-3.5 w-3.5 animate-spin"
                        aria-hidden="true"
                      />
                      <span>Đang tính phương án...</span>
                    </span>
                  )}
                </div>

                {/* Recommend Error Banner */}
                {recommendError && (
                  <div
                    role="alert"
                    className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <AlertCircle
                        className="h-4 w-4 shrink-0 text-rose-600"
                        aria-hidden="true"
                      />
                      <span className="font-medium">{recommendError}</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() =>
                        void runRecommend(targetDegreeGpa, remainingSemesters)
                      }
                      className="h-8 w-fit cursor-pointer gap-1.5 border-rose-200 bg-white text-xs font-semibold text-rose-700 hover:bg-rose-100"
                    >
                      <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Thử lại</span>
                    </Button>
                  </div>
                )}

                {/* Main Recommendation Card (Flat hairline divide-y) */}
                {!recommendData && isRecommending ? (
                  <Skeleton className="h-80 w-full rounded-xl bg-slate-100" />
                ) : recommendSim && recommendData ? (
                  <Card className="border-slate-200 bg-white shadow-xs">
                    <CardContent className="divide-y divide-slate-100 p-0">
                      {/* Part 1: 1-Sentence Conclusion + Hero CPA */}
                      <div className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-2.5 py-0.5 text-xs font-semibold",
                                getFeasibilityMeta(
                                  recommendSim.feasibility_status,
                                ).badgeClass,
                              )}
                            >
                              {
                                getFeasibilityMeta(
                                  recommendSim.feasibility_status,
                                ).label
                              }
                            </Badge>
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-2.5 py-0.5 text-xs font-semibold",
                                getDegreeClassification(
                                  recommendSim.projected_graduation_cpa,
                                ).badgeClass,
                              )}
                            >
                              {
                                getDegreeClassification(
                                  recommendSim.projected_graduation_cpa,
                                ).label
                              }
                            </Badge>
                          </div>

                          <div className="flex items-baseline gap-1.5 tabular-nums">
                            <span className="text-xs font-medium text-slate-500">
                              CPA tốt nghiệp dự kiến:
                            </span>
                            <span className="text-2xl font-extrabold tracking-tight text-slate-900">
                              {recommendSim.projected_graduation_cpa.toFixed(2)}
                            </span>
                            <span className="text-xs font-medium text-slate-500">
                              / 4.00
                            </span>
                          </div>
                        </div>

                        {recommendSim.feasibility_status ===
                        "MATHEMATICALLY_IMPOSSIBLE" ? (
                          <p className="text-sm leading-relaxed text-rose-700 tabular-nums">
                            CPA tối đa có thể đạt là{" "}
                            <strong className="font-bold">
                              {recommendSim.max_achievable_cpa.toFixed(2)}
                            </strong>
                            . Bạn có thể chọn hạ mục tiêu hạng bằng hoặc chuyển
                            sang{" "}
                            <strong className="font-semibold">
                              Tự thử nghiệm
                            </strong>{" "}
                            để thêm môn cải thiện.
                          </p>
                        ) : (
                          <p className="text-sm leading-relaxed text-slate-700 tabular-nums">
                            {recommendData.selected_courses.length === 0 ? (
                              <>
                                Bạn có thể đạt mục tiêu{" "}
                                <strong className="font-semibold text-slate-900">
                                  {targetMeta.fullLabel} ({targetMeta.threshold}
                                  )
                                </strong>{" "}
                                mà không cần học lại, nếu giữ GPA mỗi kỳ từ{" "}
                                <strong className="font-bold text-blue-700">
                                  {recommendSim.required_gpa_remaining.toFixed(
                                    2,
                                  )}
                                </strong>{" "}
                                trở lên.
                              </>
                            ) : (
                              <>
                                Để đạt mục tiêu{" "}
                                <strong className="font-semibold text-slate-900">
                                  {targetMeta.fullLabel} ({targetMeta.threshold}
                                  )
                                </strong>
                                , hệ thống đề xuất cải thiện{" "}
                                <strong className="font-bold text-slate-900">
                                  {recommendData.selected_courses.length} môn
                                </strong>{" "}
                                và duy trì GPA mỗi kỳ{" "}
                                <strong className="font-bold text-blue-700">
                                  {recommendSim.required_gpa_remaining.toFixed(
                                    2,
                                  )}
                                </strong>{" "}
                                cho các tín chỉ mới.
                              </>
                            )}
                          </p>
                        )}
                      </div>

                      {/* Part 2: Strictly 3 Core Metrics (Flat 3-col hairline) */}
                      <div className="grid grid-cols-1 divide-y divide-slate-100 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
                        <div className="space-y-1 p-5 tabular-nums">
                          <p className="text-xs font-medium text-slate-500">
                            Cần duy trì mỗi kỳ
                          </p>
                          <p className="text-xl font-bold text-slate-900">
                            {recommendSim.required_gpa_remaining.toFixed(2)}{" "}
                            <span className="text-xs font-medium text-slate-500">
                              / 4.00
                            </span>
                          </p>
                        </div>

                        <div className="space-y-1 p-5 tabular-nums">
                          <p className="text-xs font-medium text-slate-500">
                            Tải học trung bình
                          </p>
                          <p
                            className={cn(
                              "text-xl font-bold",
                              recommendSim.exceeds_credit_cap
                                ? "text-amber-700"
                                : "text-slate-900",
                            )}
                          >
                            {recommendSim.credits_per_semester.toFixed(1)}{" "}
                            <span className="text-xs font-semibold">
                              TC/kỳ
                            </span>
                          </p>
                          <p className="text-xs text-slate-500">
                            {recommendSim.total_credits_to_take} TC /{" "}
                            {remainingSemesters} kỳ
                          </p>
                        </div>

                        <div className="space-y-1 p-5 tabular-nums">
                          <p className="text-xs font-medium text-slate-500">
                            Phương án học lại
                          </p>
                          {recommendData.selected_courses.length === 0 ? (
                            <p className="text-base font-bold text-emerald-700">
                              Không cần học lại
                            </p>
                          ) : (
                            <p className="text-xl font-bold text-slate-900">
                              {recommendData.selected_courses.length} môn{" "}
                              <span className="text-sm font-semibold text-emerald-700">
                                (+{recommendSim.direct_cpa_delta.toFixed(2)}{" "}
                                CPA)
                              </span>
                            </p>
                          )}
                        </div>
                      </div>

                      {/* Part 3: Suggested Courses List + Indirect Benefit */}
                      <div className="space-y-3 p-5">
                        <p className="text-xs font-bold tracking-wide text-slate-500 uppercase">
                          Danh sách môn đề xuất cải thiện
                        </p>

                        {recommendData.selected_courses.length === 0 ? (
                          <p className="text-sm text-slate-600">
                            Bạn không cần học lại môn nào — chỉ cần giữ điểm
                            trung bình ổn định cho các tín chỉ còn lại.
                          </p>
                        ) : (
                          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
                            {recommendData.selected_courses.map((course) => (
                              <div
                                key={course.course_code}
                                className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm tabular-nums"
                              >
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-800">
                                    {course.course_code}
                                  </span>
                                  <span className="truncate font-medium text-slate-900">
                                    {course.course_name || course.course_code}
                                  </span>
                                  <span className="shrink-0 text-xs text-slate-500">
                                    ({course.credits} TC)
                                  </span>
                                </div>

                                <div className="flex shrink-0 items-center gap-2 text-xs font-semibold">
                                  <span className="text-slate-600">
                                    {gpaToLetterLabel(course.old_gpa4)} (
                                    {course.old_gpa4.toFixed(1)})
                                  </span>
                                  <ArrowRight
                                    className="h-3.5 w-3.5 text-slate-400"
                                    aria-hidden="true"
                                  />
                                  <span className="rounded bg-blue-50 px-2 py-0.5 text-blue-700">
                                    {gpaToLetterLabel(course.new_gpa4)} (
                                    {course.new_gpa4.toFixed(1)})
                                  </span>
                                </div>
                              </div>
                            ))}
                          </div>
                        )}

                        {recommendSim.spillover_cpa_delta > 0 &&
                          recommendSim.spillover_details.length > 0 && (
                            <div className="space-y-2 pt-1">
                              <p className="text-xs text-slate-600 tabular-nums">
                                Nắm chắc kiến thức các môn này còn giúp hỗ trợ
                                thêm{" "}
                                <strong className="font-semibold text-slate-900">
                                  {recommendSim.spillover_details.length} môn
                                </strong>{" "}
                                chưa học (
                                <strong className="font-semibold text-emerald-700">
                                  +{recommendSim.spillover_cpa_delta.toFixed(2)}{" "}
                                  CPA
                                </strong>
                                ).
                              </p>

                              <Collapsible
                                open={showRecommendSpillover}
                                onOpenChange={setShowRecommendSpillover}
                              >
                                <CollapsibleTrigger
                                  render={
                                    <button
                                      type="button"
                                      className="inline-flex cursor-pointer items-center gap-1 text-xs font-semibold text-blue-600 hover:text-blue-700"
                                    />
                                  }
                                >
                                  <span>
                                    Xem {recommendSim.spillover_details.length}{" "}
                                    môn được hỗ trợ
                                  </span>
                                  {showRecommendSpillover ? (
                                    <ChevronUp
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  ) : (
                                    <ChevronDown
                                      className="h-3.5 w-3.5"
                                      aria-hidden="true"
                                    />
                                  )}
                                </CollapsibleTrigger>
                                <CollapsibleContent>
                                  <div className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200 bg-slate-50/60">
                                    {recommendSim.spillover_details.map(
                                      (item) => (
                                        <div
                                          key={item.course_code}
                                          className="flex items-center justify-between gap-2 px-3.5 py-2 text-xs tabular-nums"
                                        >
                                          <div className="min-w-0">
                                            <p className="truncate font-semibold text-slate-900">
                                              {item.course_name ||
                                                item.course_code}
                                            </p>
                                            {item.block_name_vi && (
                                              <p className="text-slate-500">
                                                {item.block_name_vi}
                                              </p>
                                            )}
                                          </div>
                                          <span className="shrink-0 font-bold text-emerald-700">
                                            +{item.gpa_delta.toFixed(2)} GPA
                                          </span>
                                        </div>
                                      ),
                                    )}
                                  </div>
                                </CollapsibleContent>
                              </Collapsible>
                            </div>
                          )}

                        {/* Conditional Regulation Warning (shown ONLY when violated) */}
                        {renderRegulationWarning(recommendSim, targetDegreeGpa)}
                      </div>

                      {/* Part 4: Card Footer Actions */}
                      <div className="space-y-3 p-5">
                        <div className="flex flex-wrap items-center justify-between gap-3">
                          <Collapsible
                            open={showRecommendDetails}
                            onOpenChange={setShowRecommendDetails}
                          >
                            <CollapsibleTrigger
                              render={
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="h-9 cursor-pointer gap-1.5 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                                />
                              }
                            >
                              <span>Xem chi tiết năng lực &amp; quy chế</span>
                              {showRecommendDetails ? (
                                <ChevronUp
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronDown
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </CollapsibleTrigger>
                          </Collapsible>

                          <Button
                            type="button"
                            onClick={handleCustomizeRecommendedPlan}
                            className="h-9 cursor-pointer gap-1.5 bg-blue-600 px-4 text-xs font-semibold text-white hover:bg-blue-700"
                          >
                            <span>Tự chỉnh sửa lộ trình này</span>
                            <ArrowRight
                              className="h-3.5 w-3.5"
                              aria-hidden="true"
                            />
                          </Button>
                        </div>

                        {showRecommendDetails &&
                          renderCapacityAndRegulationDetails(
                            recommendSim,
                            targetDegreeGpa,
                          )}
                      </div>
                    </CardContent>
                  </Card>
                ) : null}
              </div>
            </TabsContent>

            {/* ===================================================== */}
            {/* TAB 2: "Tự thử nghiệm" (2-col aligned top)           */}
            {/* ===================================================== */}
            <TabsContent value="sandbox" className="space-y-4">
              {/* Top Control Bar (Full width above 2 cols so Left & Right Card tops align strictly) */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
                <div className="flex flex-wrap items-center gap-2.5">
                  <div
                    role="group"
                    aria-label="Mục tiêu hạng tốt nghiệp"
                    className="inline-flex flex-wrap rounded-lg border border-slate-200 bg-slate-50 p-1"
                  >
                    {DEGREE_TARGETS.map((item) => {
                      const isActive = targetDegreeGpa === item.value;
                      return (
                        <button
                          key={item.value}
                          type="button"
                          aria-pressed={isActive}
                          onClick={() => setCustomTargetGpa(item.value)}
                          className={cn(
                            "cursor-pointer rounded-md px-2.5 py-1 text-xs font-semibold transition-colors tabular-nums",
                            isActive
                              ? "bg-blue-600 text-white shadow-2xs"
                              : "text-slate-600 hover:bg-white hover:text-slate-900",
                          )}
                        >
                          {item.shortLabel} {item.threshold}
                        </button>
                      );
                    })}
                  </div>

                  <Select
                    value={String(remainingSemesters)}
                    onValueChange={(val) => {
                      if (val) setCustomSemesters(Number(val));
                    }}
                  >
                    <SelectTrigger
                      size="sm"
                      aria-label="Chọn số học kỳ còn lại"
                      className="h-8 w-22 cursor-pointer bg-white text-xs font-semibold tabular-nums"
                    >
                      <SelectValue>{`${remainingSemesters} kỳ`}</SelectValue>
                    </SelectTrigger>
                    <SelectContent align="start">
                      {semesterOptions.map((sem) => (
                        <SelectItem
                          key={sem}
                          value={String(sem)}
                          className="text-xs font-medium tabular-nums"
                        >
                          {sem} kỳ
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                {isSandboxDirty && (
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={handleResetSandbox}
                    className="h-8 cursor-pointer gap-1.5 px-2.5 text-xs font-semibold text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đặt lại</span>
                  </Button>
                )}
              </div>

              {/* Sandbox Simulation Error Banner */}
              {simulationError && (
                <div
                  role="alert"
                  className="flex flex-col gap-3 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs text-rose-800 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex items-center gap-2">
                    <AlertCircle
                      className="h-4 w-4 shrink-0 text-rose-600"
                      aria-hidden="true"
                    />
                    <span className="font-medium">{simulationError}</span>
                  </div>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() =>
                      void runSandboxSimulate({
                        goal: targetDegreeGpa,
                        semesters: remainingSemesters,
                        improvements: selectedImprovementsPayload,
                        expectedGpa: expectedRemainingGpa,
                        paramKey: sandboxParamKey,
                      })
                    }
                    className="h-8 w-fit cursor-pointer gap-1.5 border-rose-200 bg-white text-xs font-semibold text-rose-700 hover:bg-rose-100"
                  >
                    <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Thử lại</span>
                  </Button>
                </div>
              )}

              {/* 2-Column Sandbox Workspace */}
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                {/* LEFT COLUMN (~58% = col-span-7) */}
                <div className="space-y-4 lg:col-span-7">
                  {/* Block A: Courses to Improve */}
                  <Card className="border-slate-200 bg-white shadow-xs">
                    <CardHeader className="border-b border-slate-100 pb-3.5">
                      <CardTitle className="text-base font-bold text-slate-900">
                        Môn học cải thiện
                      </CardTitle>
                    </CardHeader>

                    <CardContent className="divide-y divide-slate-100 p-0">
                      {/* Selected Group (Only visible when N > 0) */}
                      {selectedCoursesList.length > 0 && (
                        <div>
                          <div className="bg-blue-50/50 px-4 py-2 text-xs font-bold text-blue-800 tabular-nums">
                            Đang chọn cải thiện ({selectedCoursesList.length}{" "}
                            môn)
                          </div>
                          <div className="divide-y divide-slate-100">
                            {selectedCoursesList.map(({ course, newGpa4 }) => {
                              const oneTapTargets = getOneTapTargetOptions(
                                course.old_gpa4,
                              );
                              const estGain = estimateCourseDirectGain(
                                course,
                                newGpa4,
                              );
                              return (
                                <div
                                  key={course.course_code}
                                  className="flex flex-col gap-2.5 bg-blue-50/20 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                                >
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span className="shrink-0 rounded bg-blue-100 px-1.5 py-0.5 font-mono text-xs font-bold text-blue-900">
                                        {course.course_code}
                                      </span>
                                      <span className="truncate text-sm font-semibold text-slate-900">
                                        {course.course_name ||
                                          course.course_code}
                                      </span>
                                      <span className="shrink-0 text-xs text-slate-500 tabular-nums">
                                        ({course.credits} TC)
                                      </span>
                                    </div>
                                    <div className="flex items-center gap-2 text-xs tabular-nums">
                                      <span className="rounded bg-slate-100 px-1.5 py-0.5 font-semibold text-slate-700">
                                        Cũ:{" "}
                                        {course.letter_grade ||
                                          gpaToLetterLabel(
                                            course.old_gpa4,
                                          )}{" "}
                                        ({course.old_gpa4.toFixed(1)})
                                      </span>
                                      <span className="font-semibold text-emerald-700">
                                        +{estGain.toFixed(2)} CPA
                                      </span>
                                    </div>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-1.5 tabular-nums">
                                    <div
                                      role="group"
                                      aria-label={`Chọn điểm đích môn ${course.course_code}`}
                                      className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5"
                                    >
                                      {oneTapTargets.map((m) => {
                                        const isPicked = newGpa4 === m;
                                        return (
                                          <button
                                            key={m}
                                            type="button"
                                            aria-pressed={isPicked}
                                            onClick={() =>
                                              handleSetCourseTarget(
                                                course.course_code,
                                                m,
                                              )
                                            }
                                            className={cn(
                                              "cursor-pointer rounded-md px-2 py-1 text-xs font-semibold transition-colors",
                                              isPicked
                                                ? "bg-blue-600 text-white"
                                                : "text-slate-600 hover:bg-slate-100 hover:text-slate-900",
                                            )}
                                          >
                                            {gpaToLetterLabel(m)}
                                          </button>
                                        );
                                      })}
                                    </div>

                                    <Button
                                      type="button"
                                      variant="ghost"
                                      size="icon-xs"
                                      aria-label={`Gỡ môn ${course.course_code}`}
                                      onClick={() =>
                                        handleRemoveCourse(course.course_code)
                                      }
                                      className="h-7 w-7 cursor-pointer text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                                    >
                                      <X
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Top 4-5 Suggested Retakes */}
                      <div>
                        <div className="bg-slate-50/70 px-4 py-2 text-xs font-semibold text-slate-600">
                          Gợi ý nên học lại
                        </div>

                        {topSuggestedRetakes.length === 0 ? (
                          <div className="px-4 py-5 text-xs text-slate-500">
                            {selectedCoursesList.length > 0
                              ? "Tất cả môn gợi ý đã được chọn vào danh sách phía trên."
                              : "Không có môn điểm từ C+ trở xuống trong bảng điểm."}
                          </div>
                        ) : (
                          <div className="divide-y divide-slate-100">
                            {topSuggestedRetakes.map((course) => {
                              const letter =
                                course.letter_grade ||
                                gpaToLetterLabel(course.old_gpa4);
                              const title =
                                course.course_name || course.course_code;
                              return (
                                <div
                                  key={course.course_code}
                                  className="flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-slate-50/70"
                                >
                                  <div className="min-w-0 flex-1 space-y-0.5">
                                    <div className="flex min-w-0 items-center gap-2">
                                      <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-800">
                                        {course.course_code}
                                      </span>
                                      <Tooltip>
                                        <TooltipTrigger
                                          render={
                                            <span className="line-clamp-1 text-sm font-medium text-slate-900" />
                                          }
                                        >
                                          {title}
                                        </TooltipTrigger>
                                        <TooltipContent>{title}</TooltipContent>
                                      </Tooltip>
                                    </div>
                                    <p className="truncate text-xs text-slate-500 tabular-nums">
                                      {course.credits} TC
                                      {course.block_name_vi
                                        ? ` · ${course.block_name_vi}`
                                        : ""}
                                    </p>
                                  </div>

                                  <div className="flex shrink-0 items-center gap-2 tabular-nums">
                                    <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-1 text-xs font-semibold text-slate-700">
                                      {letter} ({course.old_gpa4.toFixed(1)})
                                    </span>
                                    <Button
                                      type="button"
                                      variant="outline"
                                      size="sm"
                                      onClick={() => handleAddCourse(course)}
                                      className="h-7 cursor-pointer gap-1 border-blue-200 bg-white px-2.5 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                    >
                                      <Plus
                                        className="h-3.5 w-3.5"
                                        aria-hidden="true"
                                      />
                                      <span>Cải thiện</span>
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}
                      </div>

                      {/* Expandable Drawer for Remaining Courses in Transcript */}
                      {moreUnselectedCourses.length > 0 && (
                        <Collapsible
                          open={showMoreCourses}
                          onOpenChange={setShowMoreCourses}
                        >
                          <CollapsibleTrigger
                            render={
                              <button
                                type="button"
                                className="flex w-full cursor-pointer items-center justify-between px-4 py-3 text-left text-xs font-semibold text-blue-600 transition-colors hover:bg-slate-50"
                              />
                            }
                          >
                            <span>
                              + Tìm thêm môn khác trong bảng điểm (
                              {moreUnselectedCourses.length} môn)
                            </span>
                            {showMoreCourses ? (
                              <ChevronUp
                                className="h-4 w-4 text-slate-500"
                                aria-hidden="true"
                              />
                            ) : (
                              <ChevronDown
                                className="h-4 w-4 text-slate-500"
                                aria-hidden="true"
                              />
                            )}
                          </CollapsibleTrigger>
                          <CollapsibleContent>
                            <div className="space-y-3 border-t border-slate-100 bg-slate-50/40 p-4">
                              <div className="relative">
                                <Search
                                  className="pointer-events-none absolute top-2.5 left-2.5 h-3.5 w-3.5 text-slate-400"
                                  aria-hidden="true"
                                />
                                <Input
                                  placeholder="Tìm theo mã hoặc tên môn..."
                                  value={courseSearch}
                                  onChange={(e) =>
                                    setCourseSearch(e.target.value)
                                  }
                                  className="h-8 bg-white pl-8 text-xs"
                                />
                              </div>

                              {filteredMoreCourses.length === 0 ? (
                                <p className="py-3 text-center text-xs text-slate-500">
                                  Không tìm thấy môn học phù hợp.
                                </p>
                              ) : (
                                <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto rounded-lg border border-slate-200 bg-white">
                                  {filteredMoreCourses.map((course) => {
                                    const letter =
                                      course.letter_grade ||
                                      gpaToLetterLabel(course.old_gpa4);
                                    const title =
                                      course.course_name || course.course_code;
                                    return (
                                      <div
                                        key={course.course_code}
                                        className="flex items-center justify-between gap-3 px-3.5 py-2.5 transition-colors hover:bg-slate-50"
                                      >
                                        <div className="min-w-0 flex-1 space-y-0.5">
                                          <div className="flex min-w-0 items-center gap-2">
                                            <span className="shrink-0 rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs font-bold text-slate-800">
                                              {course.course_code}
                                            </span>
                                            <span className="line-clamp-1 text-xs font-semibold text-slate-900">
                                              {title}
                                            </span>
                                          </div>
                                          <p className="truncate text-xs text-slate-500 tabular-nums">
                                            {course.credits} TC
                                            {course.block_name_vi
                                              ? ` · ${course.block_name_vi}`
                                              : ""}
                                          </p>
                                        </div>

                                        <div className="flex shrink-0 items-center gap-2 tabular-nums">
                                          <span className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-xs font-semibold text-slate-700">
                                            {letter} ({course.old_gpa4.toFixed(1)})
                                          </span>
                                          <Button
                                            type="button"
                                            variant="outline"
                                            size="sm"
                                            onClick={() =>
                                              handleAddCourse(course)
                                            }
                                            className="h-7 cursor-pointer gap-1 border-blue-200 bg-white px-2 text-xs font-semibold text-blue-700 hover:bg-blue-50"
                                          >
                                            <Plus
                                              className="h-3.5 w-3.5"
                                              aria-hidden="true"
                                            />
                                            <span>Cải thiện</span>
                                          </Button>
                                        </div>
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          </CollapsibleContent>
                        </Collapsible>
                      )}
                    </CardContent>
                  </Card>

                  {/* Block B: Remaining Semesters Performance (3 Quick Pills + Optional Slider) */}
                  <Card className="border-slate-200 bg-white shadow-xs">
                    <CardHeader className="border-b border-slate-100 pb-3.5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <CardTitle className="text-base font-bold text-slate-900">
                          Phong độ các kỳ còn lại
                        </CardTitle>
                        <span className="text-sm font-bold text-slate-900 tabular-nums">
                          {expectedRemainingGpa !== null
                            ? `${expectedRemainingGpa.toFixed(2)} / 4.00`
                            : baselineBand
                              ? `Theo dự báo (~${baselineBand.mid.toFixed(2)})`
                              : "Mức AI dự báo"}
                        </span>
                      </div>
                    </CardHeader>
                    <CardContent className="space-y-4 pt-4">
                      <div
                        role="group"
                        aria-label="Chọn mức GPA dự kiến các kỳ còn lại"
                        className="flex flex-wrap gap-2"
                      >
                        <Button
                          type="button"
                          variant={
                            effortPreset === "ai" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => {
                            setEffortPreset("ai");
                            setCustomEffortGpa(null);
                          }}
                          className={cn(
                            "h-8 cursor-pointer text-xs font-semibold",
                            effortPreset === "ai"
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          Mức AI dự báo
                        </Button>

                        <Button
                          type="button"
                          variant={
                            effortPreset === "boost" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => setEffortPreset("boost")}
                          className={cn(
                            "h-8 cursor-pointer text-xs font-semibold tabular-nums",
                            effortPreset === "boost"
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          Cố gắng hơn (+0.3 → {boostGpaValue.toFixed(2)})
                        </Button>

                        <Button
                          type="button"
                          variant={
                            effortPreset === "custom" ? "default" : "outline"
                          }
                          size="sm"
                          onClick={() => {
                            setEffortPreset("custom");
                            if (customEffortGpa === null) {
                              setCustomEffortGpa(baselineBand?.mid ?? 2.8);
                            }
                          }}
                          className={cn(
                            "h-8 cursor-pointer text-xs font-semibold",
                            effortPreset === "custom"
                              ? "bg-blue-600 text-white hover:bg-blue-700"
                              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
                          )}
                        >
                          Tự chỉnh...
                        </Button>
                      </div>

                      {effortPreset === "custom" && (
                        <div className="space-y-2 rounded-lg border border-slate-200 bg-slate-50/50 p-3.5">
                          <Slider
                            aria-label="Tự chỉnh GPA mỗi kỳ còn lại"
                            min={1.5}
                            max={4.0}
                            step={0.05}
                            value={[
                              customEffortGpa ?? baselineBand?.mid ?? 2.8,
                            ]}
                            onValueChange={(val) => {
                              const raw = Array.isArray(val) ? val[0] : val;
                              if (typeof raw === "number" && Number.isFinite(raw)) {
                                setCustomEffortGpa(Number(raw.toFixed(2)));
                              }
                            }}
                            className="cursor-pointer"
                          />
                          <div className="flex items-center justify-between text-xs text-slate-500 tabular-nums">
                            <span>1.50</span>
                            {baselineBand && (
                              <span className="font-medium text-emerald-700">
                                Mức dự báo gốc: {baselineBand.mid.toFixed(2)}
                              </span>
                            )}
                            <span>4.00</span>
                          </div>
                        </div>
                      )}
                    </CardContent>
                  </Card>
                </div>

                {/* RIGHT STICKY COLUMN (~42% = col-span-5) */}
                <div className="space-y-4 lg:sticky lg:top-6 lg:col-span-5">
                  <Card className="border-slate-200 bg-white shadow-xs">
                    <CardHeader className="border-b border-slate-100 pb-3.5">
                      <div className="flex items-center justify-between gap-2">
                        <CardTitle className="text-base font-bold text-slate-900">
                          Kết quả mô phỏng
                        </CardTitle>
                        {isSimulating && (
                          <span className="inline-flex items-center gap-1.5 text-xs font-medium text-blue-600">
                            <Loader2
                              className="h-3.5 w-3.5 animate-spin"
                              aria-hidden="true"
                            />
                            <span>Đang tính...</span>
                          </span>
                        )}
                      </div>
                    </CardHeader>

                    {activeSandboxSim ? (
                      <CardContent className="divide-y divide-slate-100 p-0">
                        {/* 1. Core CPA + Rank & Feasibility Badges */}
                        <div className="space-y-3 p-5">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-2 py-0.5 text-xs font-semibold",
                                getFeasibilityMeta(
                                  activeSandboxSim.feasibility_status,
                                ).badgeClass,
                              )}
                            >
                              {
                                getFeasibilityMeta(
                                  activeSandboxSim.feasibility_status,
                                ).label
                              }
                            </Badge>
                            <Badge
                              variant="outline"
                              className={cn(
                                "px-2 py-0.5 text-xs font-semibold",
                                getDegreeClassification(
                                  activeSandboxSim.projected_graduation_cpa,
                                ).badgeClass,
                              )}
                            >
                              {
                                getDegreeClassification(
                                  activeSandboxSim.projected_graduation_cpa,
                                ).label
                              }
                            </Badge>
                          </div>

                          <div className="flex items-baseline gap-2 tabular-nums">
                            <span className="text-3xl font-extrabold tracking-tight text-slate-900">
                              {activeSandboxSim.projected_graduation_cpa.toFixed(
                                2,
                              )}
                            </span>
                            <span className="text-sm font-medium text-slate-500">
                              / 4.00 CPA tốt nghiệp
                            </span>
                            {activeSandboxSim.delta_cpa !== 0 && (
                              <span
                                className={cn(
                                  "ml-auto text-xs font-bold",
                                  activeSandboxSim.delta_cpa > 0
                                    ? "text-emerald-700"
                                    : "text-rose-700",
                                )}
                              >
                                {activeSandboxSim.delta_cpa > 0 ? "+" : ""}
                                {activeSandboxSim.delta_cpa.toFixed(2)}
                              </span>
                            )}
                          </div>

                          {activeSandboxSim.feasibility_status ===
                            "MATHEMATICALLY_IMPOSSIBLE" && (
                            <p className="text-xs leading-relaxed text-rose-700 tabular-nums">
                              CPA tối đa có thể đạt là{" "}
                              <strong className="font-bold">
                                {activeSandboxSim.max_achievable_cpa.toFixed(2)}
                              </strong>
                              . Hãy chọn thêm môn học cải thiện hoặc hạ mục tiêu
                              hạng bằng.
                            </p>
                          )}
                        </div>

                        {/* 2. 3 Core Metrics */}
                        <div className="space-y-3 p-5 text-xs tabular-nums">
                          <div className="grid grid-cols-2 gap-3">
                            <div>
                              <p className="text-slate-500">
                                GPA mỗi kỳ cần đạt
                              </p>
                              <p className="mt-0.5 text-lg font-bold text-slate-900">
                                {activeSandboxSim.required_gpa_remaining.toFixed(
                                  2,
                                )}{" "}
                                <span className="text-xs font-medium text-slate-500">
                                  / 4.00
                                </span>
                              </p>
                            </div>
                            <div>
                              <p className="text-slate-500">Tải trung bình</p>
                              <p
                                className={cn(
                                  "mt-0.5 text-lg font-bold",
                                  activeSandboxSim.exceeds_credit_cap
                                    ? "text-amber-700"
                                    : "text-slate-900",
                                )}
                              >
                                {activeSandboxSim.credits_per_semester.toFixed(
                                  1,
                                )}{" "}
                                <span className="text-xs font-semibold">
                                  TC/kỳ
                                </span>
                              </p>
                            </div>
                          </div>

                          <p className="border-t border-slate-100 pt-2.5 text-slate-600">
                            Tác động học lại:{" "}
                            <strong className="font-semibold text-emerald-700">
                              Trực tiếp +
                              {activeSandboxSim.direct_cpa_delta.toFixed(2)}
                            </strong>{" "}
                            ·{" "}
                            <strong className="font-semibold text-slate-800">
                              Hỗ trợ{" "}
                              {activeSandboxSim.spillover_details.length} môn
                              chưa học +
                              {activeSandboxSim.spillover_cpa_delta.toFixed(2)}
                            </strong>
                          </p>
                        </div>

                        {/* 3. Regulation Warning (if any) + Collapsible Details */}
                        <div className="space-y-3 p-5">
                          {renderRegulationWarning(
                            activeSandboxSim,
                            targetDegreeGpa,
                          )}

                          <Collapsible
                            open={showSandboxDetails}
                            onOpenChange={setShowSandboxDetails}
                          >
                            <CollapsibleTrigger
                              render={
                                <button
                                  type="button"
                                  className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-semibold text-blue-600 hover:text-blue-700"
                                />
                              }
                            >
                              <span>Chi tiết năng lực &amp; môn hỗ trợ</span>
                              {showSandboxDetails ? (
                                <ChevronUp
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              ) : (
                                <ChevronDown
                                  className="h-3.5 w-3.5"
                                  aria-hidden="true"
                                />
                              )}
                            </CollapsibleTrigger>

                            <CollapsibleContent className="mt-3 space-y-3">
                              {renderCapacityAndRegulationDetails(
                                activeSandboxSim,
                                targetDegreeGpa,
                              )}

                              {activeSandboxSim.spillover_details.length > 0 && (
                                <div className="space-y-1.5">
                                  <p className="text-xs font-semibold text-slate-700 tabular-nums">
                                    Môn chưa học được hỗ trợ (
                                    {activeSandboxSim.spillover_details.length})
                                  </p>
                                  <div className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white">
                                    {activeSandboxSim.spillover_details.map(
                                      (item) => (
                                        <div
                                          key={item.course_code}
                                          className="space-y-0.5 px-3 py-2 text-xs tabular-nums"
                                        >
                                          <div className="flex items-center justify-between gap-2">
                                            <span className="font-semibold text-slate-900">
                                              {item.course_name ||
                                                item.course_code}
                                            </span>
                                            <span className="shrink-0 font-bold text-emerald-700">
                                              +{item.gpa_delta.toFixed(2)} GPA
                                            </span>
                                          </div>
                                          <p className="text-slate-500">
                                            {item.block_name_vi ||
                                              "Khối kiến thức"}
                                            {item.source_course_names.length > 0
                                              ? ` · Từ: ${item.source_course_names.join(", ")}`
                                              : ""}
                                          </p>
                                        </div>
                                      ),
                                    )}
                                  </div>
                                </div>
                              )}
                            </CollapsibleContent>
                          </Collapsible>
                        </div>

                        {/* 4. Save Scenario A Button */}
                        <div className="p-4">
                          <Button
                            type="button"
                            variant="outline"
                            onClick={handleSaveScenarioA}
                            className="h-9 w-full cursor-pointer gap-1.5 border-slate-200 bg-white text-xs font-semibold text-slate-800 hover:bg-slate-50"
                          >
                            <BookmarkCheck
                              className="h-4 w-4 text-blue-600"
                              aria-hidden="true"
                            />
                            <span>
                              {savedScenarioA
                                ? "Cập nhật Kịch bản A để so sánh"
                                : "Lưu kịch bản để so sánh"}
                            </span>
                          </Button>
                        </div>
                      </CardContent>
                    ) : null}
                  </Card>

                  {/* Scenario A vs Current Comparison Table (Shown ONLY when savedScenarioA exists) */}
                  {savedScenarioA && activeSandboxSim && (
                    <Card className="border-slate-200 bg-white shadow-xs">
                      <CardHeader className="border-b border-slate-100 pb-3">
                        <div className="flex items-center justify-between gap-2">
                          <CardTitle className="text-sm font-bold text-slate-900">
                            So sánh Kịch bản A vs Hiện tại
                          </CardTitle>
                          <div className="flex items-center gap-1.5">
                            <Button
                              type="button"
                              variant="outline"
                              size="xs"
                              onClick={handleRestoreScenarioA}
                              className="h-7 cursor-pointer text-xs font-semibold"
                            >
                              Khôi phục A
                            </Button>
                            <Button
                              type="button"
                              variant="ghost"
                              size="icon-xs"
                              aria-label="Đóng bảng so sánh"
                              onClick={() => setSavedScenarioA(null)}
                              className="h-7 w-7 cursor-pointer text-slate-500 hover:text-slate-900"
                            >
                              <X className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          </div>
                        </div>
                      </CardHeader>
                      <CardContent className="p-0">
                        <div className="overflow-x-auto">
                          <table className="w-full text-left text-xs tabular-nums">
                            <thead className="border-b border-slate-100 bg-slate-50/70 font-semibold text-slate-600">
                              <tr>
                                <th className="px-4 py-2.5">Chỉ số</th>
                                <th className="px-3 py-2.5 text-right">
                                  Kịch bản A
                                </th>
                                <th className="px-4 py-2.5 text-right text-blue-700">
                                  Hiện tại
                                </th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-100">
                              <tr>
                                <td className="px-4 py-2.5 text-slate-600">
                                  Môn cải thiện &amp; Số kỳ
                                </td>
                                <td className="px-3 py-2.5 text-right font-medium text-slate-800">
                                  {
                                    Object.keys(
                                      savedScenarioA.selectedImprovements,
                                    ).length
                                  }{" "}
                                  môn · {savedScenarioA.remainingSemesters} kỳ
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                                  {selectedCoursesList.length} môn ·{" "}
                                  {remainingSemesters} kỳ
                                </td>
                              </tr>
                              <tr>
                                <td className="px-4 py-2.5 text-slate-600">
                                  CPA tốt nghiệp
                                </td>
                                <td className="px-3 py-2.5 text-right font-semibold text-slate-800">
                                  {savedScenarioA.simulation.projected_graduation_cpa.toFixed(
                                    2,
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-right font-bold text-blue-700">
                                  {activeSandboxSim.projected_graduation_cpa.toFixed(
                                    2,
                                  )}
                                </td>
                              </tr>
                              <tr>
                                <td className="px-4 py-2.5 text-slate-600">
                                  GPA cần phần còn lại
                                </td>
                                <td className="px-3 py-2.5 text-right font-medium text-slate-800">
                                  {savedScenarioA.simulation.required_gpa_remaining.toFixed(
                                    2,
                                  )}
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                                  {activeSandboxSim.required_gpa_remaining.toFixed(
                                    2,
                                  )}
                                </td>
                              </tr>
                              <tr>
                                <td className="px-4 py-2.5 text-slate-600">
                                  Mật độ TC/kỳ
                                </td>
                                <td className="px-3 py-2.5 text-right font-medium text-slate-800">
                                  {savedScenarioA.simulation.credits_per_semester.toFixed(
                                    1,
                                  )}{" "}
                                  TC
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold text-slate-900">
                                  {activeSandboxSim.credits_per_semester.toFixed(
                                    1,
                                  )}{" "}
                                  TC
                                </td>
                              </tr>
                              <tr>
                                <td className="px-4 py-2.5 text-slate-600">
                                  Quy chế học lại 5%
                                </td>
                                <td className="px-3 py-2.5 text-right font-medium">
                                  <span
                                    className={cn(
                                      savedScenarioA.simulation
                                        .exceeds_retake_cap
                                        ? "text-rose-700"
                                        : "text-emerald-700",
                                    )}
                                  >
                                    {(
                                      savedScenarioA.simulation.retake_ratio *
                                      100
                                    ).toFixed(1)}
                                    %{" "}
                                    {savedScenarioA.simulation
                                      .exceeds_retake_cap
                                      ? "(Vượt)"
                                      : "(Đạt)"}
                                  </span>
                                </td>
                                <td className="px-4 py-2.5 text-right font-semibold">
                                  <span
                                    className={cn(
                                      activeSandboxSim.exceeds_retake_cap
                                        ? "text-rose-700"
                                        : "text-emerald-700",
                                    )}
                                  >
                                    {(
                                      activeSandboxSim.retake_ratio * 100
                                    ).toFixed(1)}
                                    %{" "}
                                    {activeSandboxSim.exceeds_retake_cap
                                      ? "(Vượt)"
                                      : "(Đạt)"}
                                  </span>
                                </td>
                              </tr>
                            </tbody>
                          </table>
                        </div>
                      </CardContent>
                    </Card>
                  )}
                </div>
              </div>
            </TabsContent>
          </Tabs>
        ) : null}
      </div>
    </TooltipProvider>
  );
};
