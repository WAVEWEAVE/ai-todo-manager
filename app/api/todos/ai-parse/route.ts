import { NextRequest, NextResponse } from "next/server";
import { google } from "@ai-sdk/google";
import { generateObject } from "ai";
import { z } from "zod";

// 응답 스키마 정의
const TodoParseSchema = z.object({
  title: z.string().describe("할 일 제목"),
  description: z.string().optional().describe("할 일 상세 설명"),
  due_date: z.string().optional().describe("마감일 (YYYY-MM-DD 형식)"),
  due_time: z.string().optional().describe("마감 시간 (HH:mm 형식, 24시간제)"),
  priority: z.enum(["high", "medium", "low"]).describe("우선순위"),
  category: z.array(z.string()).optional().describe("카테고리 배열"),
});

type TodoParseResult = z.infer<typeof TodoParseSchema>;

// 상수 정의
const MIN_LENGTH = 2;
const MAX_LENGTH = 500;
const MAX_TITLE_LENGTH = 100;
const MIN_TITLE_LENGTH = 1;

/**
 * 입력 텍스트 전처리 함수
 */
function preprocessInput(text: string): string {
  // 1. 앞뒤 공백 제거
  let processed = text.trim();
  
  // 2. 연속된 공백을 하나로 통합
  processed = processed.replace(/\s+/g, " ");
  
  // 3. 대소문자 정규화 (한국어는 영향 없음, 영문만 처리)
  // 한국어 입력이므로 대소문자 정규화는 선택적
  
  return processed;
}

/**
 * 입력 검증 함수
 */
function validateInput(text: string): { isValid: boolean; error?: string } {
  // 1. 빈 문자열 체크
  if (!text || text.trim().length === 0) {
    return {
      isValid: false,
      error: "입력 텍스트가 비어있습니다. 할 일을 입력해주세요.",
    };
  }

  // 2. 최소 길이 제한
  if (text.trim().length < MIN_LENGTH) {
    return {
      isValid: false,
      error: `입력은 최소 ${MIN_LENGTH}자 이상이어야 합니다.`,
    };
  }

  // 3. 최대 길이 제한
  if (text.length > MAX_LENGTH) {
    return {
      isValid: false,
      error: `입력은 최대 ${MAX_LENGTH}자까지 가능합니다. (현재: ${text.length}자)`,
    };
  }

  // 4. 특수 문자나 이모지 처리 (경고만, 차단하지 않음)
  // 이모지와 특수 문자는 허용하되, 과도한 사용만 경고
  const emojiRegex = /[\u{1F300}-\u{1F9FF}]/gu;
  const emojiCount = (text.match(emojiRegex) || []).length;
  if (emojiCount > 10) {
    // 이모지가 너무 많으면 경고 (하지만 차단하지는 않음)
    console.warn(`입력에 이모지가 많이 포함되어 있습니다: ${emojiCount}개`);
  }

  return { isValid: true };
}

/**
 * 후처리 함수 - 생성된 데이터 검증 및 조정
 */
function postprocessData(
  parsedData: TodoParseResult,
  currentDate: string
): TodoParseResult {
  // 1. 제목 길이 조정
  let title = parsedData.title.trim();
  if (title.length === 0) {
    title = "할 일";
  } else if (title.length > MAX_TITLE_LENGTH) {
    title = title.substring(0, MAX_TITLE_LENGTH - 3) + "...";
  } else if (title.length < MIN_TITLE_LENGTH) {
    title = "할 일";
  }

  // 2. 날짜 검증 및 과거 날짜 처리
  let finalDueDate: string | undefined = parsedData.due_date;
  if (finalDueDate) {
    const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
    if (!dateRegex.test(finalDueDate)) {
      finalDueDate = undefined;
    } else {
      const dueDateObj = new Date(finalDueDate + "T00:00:00");
      const today = new Date(currentDate + "T00:00:00");
      if (dueDateObj < today) {
        // 과거 날짜인 경우 오늘로 설정
        finalDueDate = currentDate;
      }
    }
  }

  // 3. 시간 검증 및 기본값 설정
  let finalDueTime = parsedData.due_time || "09:00";
  const timeRegex = /^([0-1][0-9]|2[0-3]):[0-5][0-9]$/;
  if (!timeRegex.test(finalDueTime)) {
    finalDueTime = "09:00";
  }

  // 4. 우선순위 기본값 설정
  const priority = parsedData.priority || "medium";

  // 5. 카테고리 기본값 설정
  const category = parsedData.category || [];

  // 6. 설명 처리
  const description = parsedData.description?.trim() || undefined;

  return {
    title,
    description,
    due_date: finalDueDate,
    due_time: finalDueTime,
    priority,
    category,
  };
}

/**
 * 자연어로 입력된 할 일을 구조화된 데이터로 변환하는 API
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

    const { text } = body;

    // 입력 타입 검증
    if (text === undefined || text === null) {
      return NextResponse.json(
        { error: "입력 텍스트가 필요합니다. 'text' 필드를 포함해주세요." },
        { status: 400 }
      );
    }

    if (typeof text !== "string") {
      return NextResponse.json(
        { error: "입력 텍스트는 문자열이어야 합니다." },
        { status: 400 }
      );
    }

    // 입력 검증
    const validation = validateInput(text);
    if (!validation.isValid) {
      return NextResponse.json(
        { error: validation.error },
        { status: 400 }
      );
    }

    // 전처리
    const preprocessedText = preprocessInput(text);

    // 현재 날짜/시간 정보 (한국 시간 기준)
    const now = new Date();
    const koreaTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const currentDate = koreaTime.toISOString().split("T")[0]; // YYYY-MM-DD
    const currentTime = koreaTime.toTimeString().slice(0, 5); // HH:mm
    const currentDayOfWeek = koreaTime.getDay(); // 0(일요일) ~ 6(토요일)
    
    // 요일 이름 매핑
    const dayNames = ["일요일", "월요일", "화요일", "수요일", "목요일", "금요일", "토요일"];
    const currentDayName = dayNames[currentDayOfWeek];

    // Gemini API를 사용하여 자연어 파싱
    const result = await generateObject({
      model: google("gemini-2.5-flash"),
      schema: TodoParseSchema,
      prompt: `다음 자연어로 입력된 할 일을 구조화된 JSON 데이터로 변환해주세요.

입력: "${preprocessedText}"

현재 날짜/시간: ${currentDate} ${currentTime} (한국 시간, ${currentDayName})

**반드시 다음 규칙을 정확히 따라주세요:**

## 1. 제목 (title)
- 할 일의 핵심 내용만 추출하여 간결하게 작성
- 불필요한 시간, 날짜, 우선순위 표현 제거
- 예: "내일 오후 3시까지 중요한 팀회의 준비하기" → "팀 회의 준비"

## 2. 마감일 (due_date) - 필수 규칙
현재 날짜: ${currentDate} (${currentDayName})를 기준으로 정확히 계산하세요.

- "오늘" → ${currentDate}
- "내일" → 현재날짜 + 1일
- "모레" → 현재날짜 + 2일
- "이번 주 [요일]" → 가장 가까운 해당 요일 (오늘이 해당 요일이면 오늘, 아니면 이번 주의 해당 요일)
- "다음주 [요일]" → 다음주의 해당 요일
- "다음 주" → 현재날짜 + 7일
- 날짜가 명시되지 않은 경우 → null 반환
- 형식: 반드시 YYYY-MM-DD 형식으로 반환 (예: "2026-01-16")

## 3. 마감 시간 (due_time) - 필수 규칙
다음 키워드를 정확히 매핑하세요:

- "아침" → "09:00"
- "점심" → "12:00"
- "오후" → "14:00"
- "저녁" → "18:00"
- "밤" → "21:00"
- 구체적인 시간이 명시된 경우 (예: "오후 3시", "15:00", "3시") → 24시간제로 변환
- 시간이 명시되지 않은 경우 → 기본값 "09:00" 사용
- 형식: 반드시 HH:mm 형식 (24시간제, 예: "15:00")

## 4. 우선순위 (priority) - 필수 규칙
다음 키워드를 정확히 매핑하세요:

- "high": 다음 키워드가 포함된 경우 → "급하게", "중요한", "빨리", "꼭", "반드시"
- "medium": 다음 키워드가 포함된 경우 → "보통", "적당히", 또는 키워드 없음
- "low": 다음 키워드가 포함된 경우 → "여유롭게", "천천히", "언젠가"
- 기본값: "medium"

## 5. 카테고리 (category) - 필수 규칙
다음 키워드를 기반으로 카테고리를 추출하세요 (배열로 반환):

- "업무": "회의", "보고서", "프로젝트", "업무" 키워드가 포함된 경우
- "개인": "쇼핑", "친구", "가족", "개인" 키워드가 포함된 경우
- "건강": "운동", "병원", "건강", "요가" 키워드가 포함된 경우
- "학습": "공부", "책", "강의", "학습" 키워드가 포함된 경우
- 여러 카테고리가 매칭되면 모두 포함
- 명시적인 카테고리가 없으면 빈 배열 [] 반환

## 6. 설명 (description)
- 원본 입력 텍스트를 그대로 저장 (선택사항)
- 없으면 null 또는 생략 가능

## 출력 형식
반드시 다음 JSON 형식을 정확히 준수하세요:
{
  "title": "할 일 제목",
  "description": "설명 (선택사항)",
  "due_date": "YYYY-MM-DD 또는 null",
  "due_time": "HH:mm (24시간제)",
  "priority": "high | medium | low",
  "category": ["카테고리1", "카테고리2"] 또는 []
}

현재 날짜(${currentDate}, ${currentDayName})를 기준으로 모든 날짜 계산을 정확히 수행하고, 위의 모든 규칙을 반드시 준수하여 JSON 형식으로 응답해주세요.`,
    });

    const parsedData: TodoParseResult = result.object;

    // 후처리 - 데이터 검증 및 조정
    const responseData = postprocessData(parsedData, currentDate);

    return NextResponse.json(responseData);
  } catch (error: any) {
    console.error("AI 파싱 오류:", error);

    // 400: 잘못된 입력 (이미 위에서 처리되지만, 추가 검증)
    if (error.name === "ZodError" || error.message?.includes("validation")) {
      return NextResponse.json(
        { error: "입력 데이터 형식이 올바르지 않습니다. 다시 시도해주세요." },
        { status: 400 }
      );
    }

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
          retryAfter: 60, // 60초 후 재시도 권장
        },
        { status: 429 }
      );
    }

    // 401: API 키 오류
    if (
      error.message?.includes("API key") ||
      error.message?.includes("authentication") ||
      error.message?.includes("unauthorized") ||
      error.status === 401
    ) {
      return NextResponse.json(
        { error: "Gemini API 키가 유효하지 않습니다. 관리자에게 문의해주세요." },
        { status: 401 }
      );
    }

    // 500: AI 처리 실패
    return NextResponse.json(
      {
        error: "AI 처리 중 오류가 발생했습니다. 잠시 후 다시 시도해주세요.",
        details: process.env.NODE_ENV === "development" ? error.message : undefined,
      },
      { status: 500 }
    );
  }
}
