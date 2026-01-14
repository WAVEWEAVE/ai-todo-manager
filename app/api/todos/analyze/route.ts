import { NextRequest, NextResponse } from "next/server";
import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";

// 응답 스키마 정의
const TodoAnalysisSchema = z.object({
  summary: z.string().describe("할 일 목록 요약 (완료율 포함, 자연스러운 한국어)"),
  urgentTasks: z.array(z.string()).describe("긴급한 할 일 제목 목록 (최대 5개)"),
  insights: z.array(z.string()).describe("심층 인사이트 목록 (5-7개, 완료율, 시간관리, 생산성 패턴 분석)"),
  recommendations: z.array(z.string()).describe("구체적이고 실행 가능한 추천 사항 (3-5개, 시간 관리 팁, 우선순위 조정, 일정 재배치 포함)"),
  positiveFeedback: z.array(z.string()).describe("긍정적인 피드백 목록 (2-3개, 잘하고 있는 부분 강조, 격려 메시지)"),
});

type TodoAnalysisResult = z.infer<typeof TodoAnalysisSchema>;

/**
 * 할 일 목록을 분석하여 요약과 인사이트를 제공하는 API
 */
export async function POST(request: NextRequest) {
  try {
    // API 키 확인
    const apiKey = process.env.GOOGLE_GENERATIVE_AI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "GOOGLE_GENERATIVE_AI_API_KEY가 설정되지 않았습니다." },
        { status: 500 }
      );
    }

    // 요청 본문 파싱
    let body;
    try {
      body = await request.json();
    } catch (error) {
      return NextResponse.json(
        { error: "잘못된 요청 형식입니다. JSON 형식으로 요청해주세요." },
        { status: 400 }
      );
    }

    const { todos, period } = body;

    // 입력 검증
    if (!todos || !Array.isArray(todos)) {
      return NextResponse.json(
        { error: "할 일 목록 데이터가 필요합니다." },
        { status: 400 }
      );
    }

    if (!period || !["today", "week"].includes(period)) {
      return NextResponse.json(
        { error: "분석 기간(today/week)이 필요합니다." },
        { status: 400 }
      );
    }

    if (todos.length === 0) {
      return NextResponse.json(
        {
          summary: period === "today" 
            ? "오늘 등록된 할 일이 없습니다." 
            : "이번 주 등록된 할 일이 없습니다.",
          urgentTasks: [],
          insights: ["할 일을 추가하여 생산성을 높여보세요!"],
          recommendations: ["새로운 할 일을 추가해보세요."],
          positiveFeedback: ["새로운 시작을 준비하고 계시는군요! 체계적인 할 일 관리를 시작해보세요."],
        },
        { status: 200 }
      );
    }

    // 현재 날짜/시간 정보 (한국 시간 기준)
    const now = new Date();
    const koreaTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const currentDate = koreaTime.toISOString().split("T")[0]; // YYYY-MM-DD
    const currentDayOfWeek = koreaTime.getDay();
    const dayNames = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
    const currentDayName = dayNames[currentDayOfWeek];

    // 이번 주 시작일 계산 (월요일 기준)
    const weekStart = new Date(koreaTime);
    const dayDiff = currentDayOfWeek === 0 ? 6 : currentDayOfWeek - 1; // 월요일을 0으로
    weekStart.setDate(koreaTime.getDate() - dayDiff);
    weekStart.setHours(0, 0, 0, 0);
    const weekStartDate = weekStart.toISOString().split("T")[0];

    // 기본 통계 계산
    const total = todos.length;
    const completed = todos.filter((t: any) => t.completed).length;
    const pending = total - completed;
    const completionRate = total > 0 ? ((completed / total) * 100).toFixed(1) : "0.0";
    
    // 우선순위별 통계
    const highPriorityTotal = todos.filter((t: any) => t.priority === "high").length;
    const highPriorityCompleted = todos.filter((t: any) => t.priority === "high" && t.completed).length;
    const highPriorityRate = highPriorityTotal > 0 ? ((highPriorityCompleted / highPriorityTotal) * 100).toFixed(1) : "0.0";
    
    const mediumPriorityTotal = todos.filter((t: any) => t.priority === "medium").length;
    const mediumPriorityCompleted = todos.filter((t: any) => t.priority === "medium" && t.completed).length;
    const mediumPriorityRate = mediumPriorityTotal > 0 ? ((mediumPriorityCompleted / mediumPriorityTotal) * 100).toFixed(1) : "0.0";
    
    const lowPriorityTotal = todos.filter((t: any) => t.priority === "low").length;
    const lowPriorityCompleted = todos.filter((t: any) => t.priority === "low" && t.completed).length;
    const lowPriorityRate = lowPriorityTotal > 0 ? ((lowPriorityCompleted / lowPriorityTotal) * 100).toFixed(1) : "0.0";
    
    const highPriorityPending = todos.filter((t: any) => t.priority === "high" && !t.completed).length;
    const mediumPriorityPending = todos.filter((t: any) => t.priority === "medium" && !t.completed).length;
    const lowPriorityPending = todos.filter((t: any) => t.priority === "low" && !t.completed).length;

    // 시간대별 분포 계산 (전체 및 완료)
    const timeSlots: { [key: string]: { total: number; completed: number } } = {
      "아침 (09:00-12:00)": { total: 0, completed: 0 },
      "오후 (12:00-18:00)": { total: 0, completed: 0 },
      "저녁 (18:00-21:00)": { total: 0, completed: 0 },
      "밤 (21:00-24:00)": { total: 0, completed: 0 },
      "시간 미지정": { total: 0, completed: 0 },
    };

    todos.forEach((todo: any) => {
      let timeSlot = "시간 미지정";
      if (todo.due_date) {
        const dueDate = new Date(todo.due_date);
        const hour = dueDate.getHours();
        if (hour >= 9 && hour < 12) {
          timeSlot = "아침 (09:00-12:00)";
        } else if (hour >= 12 && hour < 18) {
          timeSlot = "오후 (12:00-18:00)";
        } else if (hour >= 18 && hour < 21) {
          timeSlot = "저녁 (18:00-21:00)";
        } else if (hour >= 21) {
          timeSlot = "밤 (21:00-24:00)";
        }
      }
      timeSlots[timeSlot].total++;
      if (todo.completed) {
        timeSlots[timeSlot].completed++;
      }
    });

    // 요일별 완료 패턴 (이번 주 요약일 때만)
    const dayPattern: { [key: string]: { total: number; completed: number } } = {
      "월요일": { total: 0, completed: 0 },
      "화요일": { total: 0, completed: 0 },
      "수요일": { total: 0, completed: 0 },
      "목요일": { total: 0, completed: 0 },
      "금요일": { total: 0, completed: 0 },
      "토요일": { total: 0, completed: 0 },
      "일요일": { total: 0, completed: 0 },
    };

    if (period === "week") {
      todos.forEach((todo: any) => {
        if (todo.due_date) {
          const dueDate = new Date(todo.due_date);
          const dayName = dayNames[dueDate.getDay()];
          dayPattern[dayName].total++;
          if (todo.completed) {
            dayPattern[dayName].completed++;
          }
        }
      });
    }

    // 마감일 준수율 및 연기된 할 일 분석
    const today = new Date(currentDate);
    today.setHours(0, 0, 0, 0);
    
    const tasksWithDueDate = todos.filter((t: any) => t.due_date);
    const overdueTasks = tasksWithDueDate.filter((t: any) => {
      if (t.completed) return false;
      const dueDate = new Date(t.due_date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate < today;
    });
    
    const onTimeCompleted = tasksWithDueDate.filter((t: any) => {
      if (!t.completed) return false;
      const dueDate = new Date(t.due_date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate >= today || (dueDate < today && t.completed);
    });
    
    const deadlineComplianceRate = tasksWithDueDate.length > 0
      ? ((onTimeCompleted.length / tasksWithDueDate.length) * 100).toFixed(1)
      : "0.0";

    // 카테고리별 완료 패턴
    const categoryStats: { [key: string]: { total: number; completed: number } } = {};
    todos.forEach((todo: any) => {
      if (todo.category && Array.isArray(todo.category) && todo.category.length > 0) {
        todo.category.forEach((cat: string) => {
          if (!categoryStats[cat]) {
            categoryStats[cat] = { total: 0, completed: 0 };
          }
          categoryStats[cat].total++;
          if (todo.completed) {
            categoryStats[cat].completed++;
          }
        });
      }
    });

    // 완료하기 쉬운 작업 특징 분석
    const completedTasks = todos.filter((t: any) => t.completed);
    const pendingTasks = todos.filter((t: any) => !t.completed);
    
    const avgCompletedPriority = completedTasks.length > 0
      ? completedTasks.reduce((sum: number, t: any) => {
          const priorityValue = t.priority === "high" ? 3 : t.priority === "medium" ? 2 : 1;
          return sum + priorityValue;
        }, 0) / completedTasks.length
      : 0;
    
    const avgPendingPriority = pendingTasks.length > 0
      ? pendingTasks.reduce((sum: number, t: any) => {
          const priorityValue = t.priority === "high" ? 3 : t.priority === "medium" ? 2 : 1;
          return sum + priorityValue;
        }, 0) / pendingTasks.length
      : 0;

    // 마감일 임박 작업 찾기 (내일까지)
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    const urgentTasks = todos
      .filter((t: any) => {
        if (t.completed) return false;
        if (!t.due_date) return false;
        const dueDate = new Date(t.due_date);
        dueDate.setHours(0, 0, 0, 0);
        return dueDate <= tomorrow;
      })
      .map((t: any) => t.title)
      .slice(0, 5);

    // 할 일 목록을 문자열로 변환
    const todosText = todos
      .map((todo: any, index: number) => {
        let dueDateStr = "마감일 없음";
        let dueTimeStr = "";
        
        if (todo.due_date) {
          const dueDate = new Date(todo.due_date);
          dueDateStr = dueDate.toLocaleDateString("ko-KR");
          // 시간 정보 추출 (due_date에 시간이 포함된 경우)
          const hours = dueDate.getHours();
          const minutes = dueDate.getMinutes();
          if (hours !== 0 || minutes !== 0) {
            dueTimeStr = ` ${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}`;
          } else if (todo.due_time) {
            dueTimeStr = ` ${todo.due_time}`;
          }
        }
        
        return `${index + 1}. ${todo.title} (${todo.completed ? "완료" : "미완료"}, 우선순위: ${todo.priority}, 마감: ${dueDateStr}${dueTimeStr})`;
      })
      .join("\n");

    // Gemini API를 사용하여 분석
    const result = await generateObject({
      model: google("gemini-2.5-flash"),
      schema: TodoAnalysisSchema,
      prompt: `당신은 할 일 관리 전문가입니다. 다음 할 일 목록을 심층 분석하여 사용자에게 실용적이고 동기부여가 되는 인사이트를 제공해주세요.

**분석 기간**: ${period === "today" ? "오늘 (${currentDate}, ${currentDayName})" : "이번 주 (${weekStartDate} ~ ${currentDate})"}
**현재 시점**: ${currentDate} ${currentDayName}

**할 일 목록**:
${todosText}

**=== 1. 완료율 분석 ===**
- 전체 완료율: ${completionRate}% (${completed}/${total}개 완료)
- 우선순위별 완료율:
  * 높음: ${highPriorityRate}% (${highPriorityCompleted}/${highPriorityTotal}개 완료)
  * 보통: ${mediumPriorityRate}% (${mediumPriorityCompleted}/${mediumPriorityTotal}개 완료)
  * 낮음: ${lowPriorityRate}% (${lowPriorityCompleted}/${lowPriorityTotal}개 완료)
- 미완료 우선순위 분포: 높음 ${highPriorityPending}개, 보통 ${mediumPriorityPending}개, 낮음 ${lowPriorityPending}개

**=== 2. 시간 관리 분석 ===**
- 마감일 준수율: ${deadlineComplianceRate}% (${onTimeCompleted.length}/${tasksWithDueDate.length}개)
- 연기된 할 일: ${overdueTasks.length}개 (마감일이 지났는데 미완료)
- 시간대별 업무 집중도:
${Object.entries(timeSlots)
  .map(([slot, stats]) => {
    const completionRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : "0.0";
    return `  * ${slot}: 총 ${stats.total}개 (완료 ${stats.completed}개, ${completionRate}%)`;
  })
  .join("\n")}
${period === "week" ? `- 요일별 완료 패턴:
${Object.entries(dayPattern)
  .filter(([_, stats]) => stats.total > 0)
  .map(([day, stats]) => {
    const completionRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : "0.0";
    return `  * ${day}: 총 ${stats.total}개 (완료 ${stats.completed}개, ${completionRate}%)`;
  })
  .join("\n")}` : ""}

**=== 3. 생산성 패턴 ===**
- 완료된 작업의 평균 우선순위: ${avgCompletedPriority.toFixed(2)} (높음=3, 보통=2, 낮음=1)
- 미완료 작업의 평균 우선순위: ${avgPendingPriority.toFixed(2)}
${Object.keys(categoryStats).length > 0 ? `- 카테고리별 완료 패턴:
${Object.entries(categoryStats)
  .map(([cat, stats]) => {
    const completionRate = stats.total > 0 ? ((stats.completed / stats.total) * 100).toFixed(1) : "0.0";
    return `  * ${cat}: 총 ${stats.total}개 (완료 ${stats.completed}개, ${completionRate}%)`;
  })
  .join("\n")}` : ""}

**=== 4. 긴급 작업 ===**
${urgentTasks.length > 0 ? `내일까지 마감인 미완료 작업: ${urgentTasks.join(", ")}` : "내일까지 마감인 긴급 작업 없음"}

**=== 분석 요청 사항 ===**

${period === "today" 
  ? `**오늘의 요약**에 집중해주세요:
- 당일 집중도와 남은 할 일 우선순위 제시
- 오늘 하루 동안의 생산성 평가
- 남은 시간을 효율적으로 활용하는 방법 제안` 
  : `**이번 주 요약**에 집중해주세요:
- 주간 패턴 분석 (요일별, 시간대별)
- 이번 주의 성과와 개선점
- 다음 주 계획 수립을 위한 제안`}

다음 형식으로 분석 결과를 제공해주세요:

1. **summary** (1-2문장):
   - 완료율과 주요 성과를 자연스러운 한국어로 요약
   - ${period === "today" ? "오늘 하루의 집중도와 남은 할 일" : "이번 주의 전체적인 패턴"}을 포함
   - 예: "총 8개의 할 일 중 5개를 완료하여 62.5%의 완료율을 달성했습니다."

2. **urgentTasks** (최대 5개):
   - 내일까지 마감인 미완료 작업의 제목만 나열

3. **insights** (5-7개, 심층 분석):
   - **완료율 분석**: 우선순위별 완료 패턴, 이전 기간 대비 개선도 (가능한 경우)
   - **시간 관리 분석**: 마감일 준수율, 연기된 할 일의 빈도 및 패턴, 시간대별 집중도
   - **생산성 패턴**: 가장 생산적인 요일/시간대, 자주 미루는 작업 유형, 완료하기 쉬운 작업의 공통 특징
   - 자연스럽고 이해하기 쉬운 한국어 문장으로 작성
   - 구체적인 수치와 패턴을 언급

4. **recommendations** (3-5개, 실행 가능한 구체적 조언):
   - **시간 관리 팁**: 구체적인 시간 배분 방법, 일정 조정 제안
   - **우선순위 조정**: 우선순위 재배치 제안, 중요도 재평가
   - **일정 재배치**: 업무 과부하를 줄이는 분산 전략, 시간대별 업무 재배치
   - 바로 실천할 수 있는 구체적인 액션 아이템으로 작성
   - 예: "오후 시간대에 집중된 3개의 할 일을 아침 시간대로 1개씩 이동하여 하루 일정을 균형있게 분산하세요."

5. **positiveFeedback** (2-3개, 긍정적 피드백):
   - 사용자가 잘하고 있는 부분을 구체적으로 강조
   - 개선점을 격려하는 긍정적 톤으로 제시
   - 동기부여가 되는 메시지 포함
   - 예: "높은 우선순위 작업의 완료율이 80%로 매우 우수합니다! 중요한 일을 먼저 처리하는 습관이 잘 형성되어 있네요."
   - 예: "이번 주 ${completed}개의 할 일을 완료하셨습니다. 꾸준한 노력이 보입니다!"

**작성 원칙**:
- 모든 문장을 자연스럽고 친근한 한국어로 작성
- 사용자가 이해하기 쉽고 바로 실천할 수 있는 내용으로 구성
- 긍정적이고 격려하는 톤 유지
- 구체적인 수치와 패턴을 활용하여 신뢰성 있는 분석 제공
- ${period === "today" ? "오늘 하루에 집중" : "주간 패턴에 집중"}하여 실용적인 조언 제공`,
    });

    const analysisResult: TodoAnalysisResult = result.object;

    return NextResponse.json(analysisResult);
  } catch (error: any) {
    console.error("AI 분석 오류:", error);

    // 429: API 호출 한도 초과
    if (
      error.message?.includes("rate limit") ||
      error.message?.includes("quota") ||
      error.message?.includes("429") ||
      error.status === 429
    ) {
      return NextResponse.json(
        {
          error: "API 사용량 한도를 초과했습니다. 잠시 후 다시 시도해주세요.",
          retryAfter: 60,
        },
        { status: 429 }
      );
    }

    // 401: API 키 오류
    if (
      error.message?.includes("API key") ||
      error.message?.includes("authentication") ||
      error.status === 401
    ) {
      return NextResponse.json(
        { error: "Gemini API 키가 유효하지 않습니다." },
        { status: 401 }
      );
    }

    // 500: AI 처리 실패
    return NextResponse.json(
      {
        error: "AI 분석 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}
