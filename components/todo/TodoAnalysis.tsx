"use client";

import { useState } from "react";
import {
  Sparkles,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lightbulb,
  TrendingUp,
  Target,
  Calendar,
  Clock,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";
import { Todo, TodoPriority } from "./types";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { cn } from "@/lib/utils";

interface TodoAnalysisProps {
  todos: Todo[];
}

interface AnalysisResult {
  summary: string;
  urgentTasks: string[];
  insights: string[];
  recommendations: string[];
  positiveFeedback: string[];
}

/**
 * 할 일 목록 AI 분석 컴포넌트
 */
const TodoAnalysis = ({ todos }: TodoAnalysisProps) => {
  const [activeTab, setActiveTab] = useState<"today" | "week">("today");
  const [isLoading, setIsLoading] = useState(false);
  const [todayResult, setTodayResult] = useState<AnalysisResult | null>(null);
  const [weekResult, setWeekResult] = useState<AnalysisResult | null>(null);
  const [error, setError] = useState<string>("");

  // 오늘 날짜 기준 필터링
  const getTodayTodos = () => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return todos.filter((todo) => {
      if (!todo.due_date) return false;
      const dueDate = new Date(todo.due_date);
      dueDate.setHours(0, 0, 0, 0);
      return dueDate.getTime() === today.getTime();
    });
  };

  // 이번 주 날짜 기준 필터링 (월요일부터 일요일까지)
  const getWeekTodos = () => {
    const now = new Date();
    const koreaTime = new Date(now.toLocaleString("en-US", { timeZone: "Asia/Seoul" }));
    const currentDayOfWeek = koreaTime.getDay();

    // 이번 주 시작일 계산 (월요일 기준)
    const weekStart = new Date(koreaTime);
    const dayDiff = currentDayOfWeek === 0 ? 6 : currentDayOfWeek - 1;
    weekStart.setDate(koreaTime.getDate() - dayDiff);
    weekStart.setHours(0, 0, 0, 0);

    // 이번 주 종료일 계산 (일요일)
    const weekEnd = new Date(weekStart);
    weekEnd.setDate(weekStart.getDate() + 6);
    weekEnd.setHours(23, 59, 59, 999);

    return todos.filter((todo) => {
      if (!todo.due_date) return false;
      const dueDate = new Date(todo.due_date);
      return dueDate >= weekStart && dueDate <= weekEnd;
    });
  };

  const handleAnalyze = async (period: "today" | "week") => {
    setIsLoading(true);
    setError("");

    try {
      const targetTodos = period === "today" ? getTodayTodos() : getWeekTodos();

      const response = await fetch("/api/todos/analyze", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          todos: targetTodos,
          period,
        }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "분석 중 오류가 발생했습니다.");
      }

      const result = await response.json();
      if (period === "today") {
        setTodayResult(result);
      } else {
        setWeekResult(result);
      }
    } catch (err: any) {
      console.error("AI 분석 오류:", err);
      setError(err.message || "분석 중 오류가 발생했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const todayTodos = getTodayTodos();
  const weekTodos = getWeekTodos();
  const todayHasTodos = todayTodos.length > 0;
  const weekHasTodos = weekTodos.length > 0;

  // 오늘의 완료율 계산
  const todayCompleted = todayTodos.filter((t) => t.completed).length;
  const todayCompletionRate = todayHasTodos
    ? Math.round((todayCompleted / todayTodos.length) * 100)
    : 0;

  // 이번 주 완료율 계산
  const weekCompleted = weekTodos.filter((t) => t.completed).length;
  const weekCompletionRate = weekHasTodos
    ? Math.round((weekCompleted / weekTodos.length) * 100)
    : 0;

  // 우선순위 색상
  const priorityColors = {
    high: "bg-destructive/10 text-destructive border-destructive/20",
    medium: "bg-yellow-500/10 text-yellow-700 dark:text-yellow-400 border-yellow-500/20",
    low: "bg-muted text-muted-foreground border-border",
  };

  const priorityLabels = {
    high: "높음",
    medium: "보통",
    low: "낮음",
  };

  // 현재 탭의 결과
  const currentResult = activeTab === "today" ? todayResult : weekResult;
  const currentHasTodos = activeTab === "today" ? todayHasTodos : weekHasTodos;
  const currentCompletionRate = activeTab === "today" ? todayCompletionRate : weekCompletionRate;
  const currentTodos = activeTab === "today" ? todayTodos : weekTodos;
  const currentPending = currentTodos.filter((t) => !t.completed);

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="size-5 text-primary" />
          AI 요약 및 분석
        </CardTitle>
      </CardHeader>
      <CardContent>
        <Tabs value={activeTab} onValueChange={(value) => setActiveTab(value as "today" | "week")}>
          <TabsList className="w-full">
            <TabsTrigger value="today" className="flex-1">
              오늘의 요약
            </TabsTrigger>
            <TabsTrigger value="week" className="flex-1">
              이번 주 요약
            </TabsTrigger>
          </TabsList>

          {/* 오늘의 요약 탭 */}
          <TabsContent value="today" className="mt-4 space-y-4">
            {!todayHasTodos ? (
              <div className="text-center py-12 text-muted-foreground">
                <Calendar className="size-12 mx-auto mb-4 opacity-50" />
                <p className="font-medium">오늘 등록된 할 일이 없습니다.</p>
                <p className="text-sm mt-2">할 일을 추가한 후 분석해보세요.</p>
              </div>
            ) : (
              <>
                {/* 통계 카드 */}
                <div className="grid gap-4 md:grid-cols-2">
                  {/* 완료율 카드 */}
                  <Card className="p-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">완료율</span>
                        <span className="text-2xl font-bold">{todayCompletionRate}%</span>
                      </div>
                      <Progress value={todayCompletionRate} className="h-3" />
                      <div className="text-xs text-muted-foreground">
                        {todayCompleted}개 완료 / {todayTodos.length}개 전체
                      </div>
                    </div>
                  </Card>

                  {/* 남은 할 일 카드 */}
                  <Card className="p-4">
                    <div className="space-y-2">
                      <span className="text-sm font-medium text-muted-foreground">남은 할 일</span>
                      <div className="text-2xl font-bold">{currentPending.length}개</div>
                      <div className="text-xs text-muted-foreground">
                        {currentPending.filter((t) => t.priority === "high").length}개 높은 우선순위
                      </div>
                    </div>
                  </Card>
                </div>

                {/* AI 요약 버튼 */}
                {!todayResult && !isLoading && (
                  <Button
                    onClick={() => handleAnalyze("today")}
                    className="w-full"
                    size="lg"
                    disabled={!todayHasTodos}
                  >
                    <Sparkles className="mr-2 size-4" />
                    AI 요약 보기
                  </Button>
                )}

                {/* 로딩 상태 */}
                {isLoading && activeTab === "today" && (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <Loader2 className="size-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">AI가 분석 중입니다...</p>
                  </div>
                )}

                {/* 오류 상태 */}
                {error && activeTab === "today" && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertTitle>오류 발생</AlertTitle>
                    <AlertDescription className="flex items-center justify-between">
                      <span>{error}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAnalyze("today")}
                        className="ml-4"
                      >
                        <RefreshCw className="mr-2 size-4" />
                        재시도
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {/* 분석 결과 */}
                {todayResult && !isLoading && (
                  <div className="space-y-4">
                    {/* 요약 */}
                    <Card className="p-4 bg-primary/5 border-primary/20">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="size-5 text-primary mt-0.5 shrink-0" />
                        <div className="flex-1">
                          <h4 className="font-semibold mb-2">📊 오늘의 요약</h4>
                          <p className="text-sm leading-relaxed">{todayResult.summary}</p>
                        </div>
                      </div>
                    </Card>

                    {/* 집중해야 할 작업 */}
                    {todayResult.urgentTasks.length > 0 && (
                      <Card className="p-4 border-destructive/20 bg-destructive/5">
                        <div className="flex items-start gap-3">
                          <AlertTriangle className="size-5 text-destructive mt-0.5 shrink-0" />
                          <div className="flex-1">
                            <h4 className="font-semibold mb-3 flex items-center gap-2">
                              🎯 집중해야 할 작업
                            </h4>
                            <div className="space-y-2">
                              {todayResult.urgentTasks.map((task, index) => (
                                <div
                                  key={index}
                                  className="flex items-center gap-2 p-2 rounded-md bg-background border border-destructive/20"
                                >
                                  <span className="text-destructive font-medium">{index + 1}.</span>
                                  <span className="text-sm font-medium">{task}</span>
                                </div>
                              ))}
                            </div>
                          </div>
                        </div>
                      </Card>
                    )}

                    {/* 남은 할 일 목록 */}
                    {currentPending.length > 0 && (
                      <Card className="p-4">
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <Clock className="size-4" />
                          남은 할 일 목록
                        </h4>
                        <div className="space-y-2">
                          {currentPending
                            .sort((a, b) => {
                              const priorityOrder = { high: 3, medium: 2, low: 1 };
                              return priorityOrder[b.priority] - priorityOrder[a.priority];
                            })
                            .map((todo) => (
                              <div
                                key={todo.id}
                                className={cn(
                                  "flex items-center justify-between p-3 rounded-lg border",
                                  todo.priority === "high" &&
                                    "bg-destructive/5 border-destructive/20"
                                )}
                              >
                                <div className="flex-1 min-w-0">
                                  <p className="text-sm font-medium truncate">{todo.title}</p>
                                  {todo.description && (
                                    <p className="text-xs text-muted-foreground mt-1 line-clamp-1">
                                      {todo.description}
                                    </p>
                                  )}
                                </div>
                                <Badge
                                  variant="outline"
                                  className={cn("ml-2 shrink-0", priorityColors[todo.priority])}
                                >
                                  {priorityLabels[todo.priority]}
                                </Badge>
                              </div>
                            ))}
                        </div>
                      </Card>
                    )}

                    {/* 인사이트 카드들 */}
                    {todayResult.insights.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Lightbulb className="size-4 text-yellow-500" />
                          💡 인사이트
                        </h4>
                        <div className="grid gap-3 md:grid-cols-2">
                          {todayResult.insights.map((insight, index) => {
                            const emoji = index % 3 === 0 ? "💡" : index % 3 === 1 ? "⚠️" : "🎯";
                            return (
                              <Card key={index} className="p-3">
                                <div className="flex items-start gap-2">
                                  <span className="text-lg">{emoji}</span>
                                  <p className="text-sm leading-relaxed flex-1">{insight}</p>
                                </div>
                              </Card>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 긍정적 피드백 */}
                    {todayResult.positiveFeedback && todayResult.positiveFeedback.length > 0 && (
                      <Card className="p-4 bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                        <h4 className="font-semibold mb-3 flex items-center gap-2 text-green-700 dark:text-green-400">
                          <CheckCircle2 className="size-4" />
                          ✨ 잘하고 계세요!
                        </h4>
                        <div className="space-y-2">
                          {todayResult.positiveFeedback.map((feedback, index) => (
                            <div
                              key={index}
                              className="flex items-start gap-2 text-sm text-green-700 dark:text-green-300"
                            >
                              <span className="text-green-500 dark:text-green-400 mt-1">✨</span>
                              <span>{feedback}</span>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* 추천 사항 */}
                    {todayResult.recommendations.length > 0 && (
                      <Card className="p-4">
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <TrendingUp className="size-4 text-green-500" />
                          📋 실행 가능한 추천
                        </h4>
                        <div className="space-y-2">
                          {todayResult.recommendations.map((recommendation, index) => (
                            <div
                              key={index}
                              className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 border"
                            >
                              <div className="flex items-center justify-center size-6 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 shrink-0 mt-0.5">
                                <span className="text-xs font-bold">{index + 1}</span>
                              </div>
                              <p className="text-sm leading-relaxed flex-1">{recommendation}</p>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}
                  </div>
                )}
              </>
            )}
          </TabsContent>

          {/* 이번 주 요약 탭 */}
          <TabsContent value="week" className="mt-4 space-y-4">
            {!weekHasTodos ? (
              <div className="text-center py-12 text-muted-foreground">
                <Calendar className="size-12 mx-auto mb-4 opacity-50" />
                <p className="font-medium">이번 주 등록된 할 일이 없습니다.</p>
                <p className="text-sm mt-2">할 일을 추가한 후 분석해보세요.</p>
              </div>
            ) : (
              <>
                {/* 통계 카드 */}
                <div className="grid gap-4 md:grid-cols-2">
                  {/* 주간 완료율 카드 */}
                  <Card className="p-4">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-sm font-medium text-muted-foreground">주간 완료율</span>
                        <span className="text-2xl font-bold">{weekCompletionRate}%</span>
                      </div>
                      <Progress value={weekCompletionRate} className="h-3" />
                      <div className="text-xs text-muted-foreground">
                        {weekCompleted}개 완료 / {weekTodos.length}개 전체
                      </div>
                    </div>
                  </Card>

                  {/* 주간 통계 카드 */}
                  <Card className="p-4">
                    <div className="space-y-2">
                      <span className="text-sm font-medium text-muted-foreground">이번 주 통계</span>
                      <div className="text-2xl font-bold">{weekTodos.length}개</div>
                      <div className="text-xs text-muted-foreground">
                        평균 일일 {Math.round(weekTodos.length / 7)}개
                      </div>
                    </div>
                  </Card>
                </div>

                {/* AI 요약 버튼 */}
                {!weekResult && !isLoading && (
                  <Button
                    onClick={() => handleAnalyze("week")}
                    className="w-full"
                    size="lg"
                    disabled={!weekHasTodos}
                  >
                    <Sparkles className="mr-2 size-4" />
                    AI 요약 보기
                  </Button>
                )}

                {/* 로딩 상태 */}
                {isLoading && activeTab === "week" && (
                  <div className="flex flex-col items-center justify-center py-12 space-y-4">
                    <Loader2 className="size-8 animate-spin text-primary" />
                    <p className="text-sm text-muted-foreground">AI가 분석 중입니다...</p>
                  </div>
                )}

                {/* 오류 상태 */}
                {error && activeTab === "week" && (
                  <Alert variant="destructive">
                    <AlertCircle className="size-4" />
                    <AlertTitle>오류 발생</AlertTitle>
                    <AlertDescription className="flex items-center justify-between">
                      <span>{error}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleAnalyze("week")}
                        className="ml-4"
                      >
                        <RefreshCw className="mr-2 size-4" />
                        재시도
                      </Button>
                    </AlertDescription>
                  </Alert>
                )}

                {/* 분석 결과 */}
                {weekResult && !isLoading && (
                  <div className="space-y-4">
                    {/* 요약 */}
                    <Card className="p-4 bg-primary/5 border-primary/20">
                      <div className="flex items-start gap-3">
                        <CheckCircle2 className="size-5 text-primary mt-0.5 shrink-0" />
                        <div className="flex-1">
                          <h4 className="font-semibold mb-2">📊 이번 주 요약</h4>
                          <p className="text-sm leading-relaxed">{weekResult.summary}</p>
                        </div>
                      </div>
                    </Card>

                    {/* 주간 트렌드 (간단한 시각화) */}
                    <Card className="p-4">
                      <h4 className="font-semibold mb-3 flex items-center gap-2">
                        <TrendingUp className="size-4" />
                        📈 주간 완료율 트렌드
                      </h4>
                      <div className="space-y-2">
                        <div className="flex items-center justify-between text-sm">
                          <span className="text-muted-foreground">완료율</span>
                          <span className="font-semibold">{weekCompletionRate}%</span>
                        </div>
                        <Progress value={weekCompletionRate} className="h-4" />
                        <div className="text-xs text-muted-foreground mt-2">
                          {weekCompleted}개 완료 / {weekTodos.length}개 전체
                        </div>
                      </div>
                    </Card>

                    {/* 긴급 작업 */}
                    {weekResult.urgentTasks.length > 0 && (
                      <Card className="p-4 border-destructive/20 bg-destructive/5">
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <AlertTriangle className="size-4 text-destructive" />
                          ⚠️ 긴급 작업
                        </h4>
                        <div className="flex flex-wrap gap-2">
                          {weekResult.urgentTasks.map((task, index) => (
                            <Badge key={index} variant="destructive" className="text-sm">
                              {task}
                            </Badge>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* 인사이트 카드들 */}
                    {weekResult.insights.length > 0 && (
                      <div className="space-y-3">
                        <h4 className="font-semibold flex items-center gap-2">
                          <Lightbulb className="size-4 text-yellow-500" />
                          💡 인사이트
                        </h4>
                        <div className="grid gap-3 md:grid-cols-2">
                          {weekResult.insights.map((insight, index) => {
                            const emoji = index % 3 === 0 ? "💡" : index % 3 === 1 ? "⚠️" : "🎯";
                            return (
                              <Card key={index} className="p-3">
                                <div className="flex items-start gap-2">
                                  <span className="text-lg">{emoji}</span>
                                  <p className="text-sm leading-relaxed flex-1">{insight}</p>
                                </div>
                              </Card>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* 긍정적 피드백 */}
                    {weekResult.positiveFeedback && weekResult.positiveFeedback.length > 0 && (
                      <Card className="p-4 bg-green-50 dark:bg-green-950/20 border-green-200 dark:border-green-800">
                        <h4 className="font-semibold mb-3 flex items-center gap-2 text-green-700 dark:text-green-400">
                          <CheckCircle2 className="size-4" />
                          ✨ 잘하고 계세요!
                        </h4>
                        <div className="space-y-2">
                          {weekResult.positiveFeedback.map((feedback, index) => (
                            <div
                              key={index}
                              className="flex items-start gap-2 text-sm text-green-700 dark:text-green-300"
                            >
                              <span className="text-green-500 dark:text-green-400 mt-1">✨</span>
                              <span>{feedback}</span>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* 추천 사항 */}
                    {weekResult.recommendations.length > 0 && (
                      <Card className="p-4">
                        <h4 className="font-semibold mb-3 flex items-center gap-2">
                          <TrendingUp className="size-4 text-green-500" />
                          📋 실행 가능한 추천
                        </h4>
                        <div className="space-y-2">
                          {weekResult.recommendations.map((recommendation, index) => (
                            <div
                              key={index}
                              className="flex items-start gap-3 p-3 rounded-lg bg-muted/50 border"
                            >
                              <div className="flex items-center justify-center size-6 rounded-full bg-green-500/10 text-green-600 dark:text-green-400 shrink-0 mt-0.5">
                                <span className="text-xs font-bold">{index + 1}</span>
                              </div>
                              <p className="text-sm leading-relaxed flex-1">{recommendation}</p>
                            </div>
                          ))}
                        </div>
                      </Card>
                    )}

                    {/* 다음 주 계획 제안 */}
                    <Card className="p-4 bg-blue-50 dark:bg-blue-950/20 border-blue-200 dark:border-blue-800">
                      <h4 className="font-semibold mb-3 flex items-center gap-2 text-blue-700 dark:text-blue-400">
                        <Target className="size-4" />
                        🎯 다음 주 계획 제안
                      </h4>
                      <p className="text-sm text-blue-700 dark:text-blue-300 leading-relaxed">
                        이번 주 패턴을 바탕으로 다음 주에는 더 효율적인 일정 관리가 가능합니다.
                        AI 추천 사항을 참고하여 다음 주 계획을 세워보세요.
                      </p>
                    </Card>
                  </div>
                )}
              </>
            )}
          </TabsContent>
        </Tabs>
      </CardContent>
    </Card>
  );
};

export default TodoAnalysis;
