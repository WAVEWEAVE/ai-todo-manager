"use client";

import { useState, useEffect } from "react";
import { CalendarIcon, Sparkles, Loader2 } from "lucide-react";
import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { Todo, TodoFormData, TodoPriority } from "./types";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Calendar } from "@/components/ui/calendar";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import { Separator } from "@/components/ui/separator";

interface TodoFormProps {
  todo?: Todo;
  onSubmit: (data: TodoFormData) => void;
  onCancel?: () => void;
}

/**
 * 할일 추가/편집 폼 컴포넌트
 */
const TodoForm = ({ todo, onSubmit, onCancel }: TodoFormProps) => {
  const [formData, setFormData] = useState<TodoFormData>({
    title: "",
    description: "",
    due_date: undefined,
    priority: "medium",
    category: [],
  });

  const [categoryInput, setCategoryInput] = useState("");
  const [isCalendarOpen, setIsCalendarOpen] = useState(false);
  
  // AI 자연어 입력 관련 상태
  const [aiInput, setAiInput] = useState("");
  const [isAiLoading, setIsAiLoading] = useState(false);
  const [aiError, setAiError] = useState("");

  useEffect(() => {
    if (todo) {
      setFormData({
        title: todo.title,
        description: todo.description || "",
        due_date: todo.due_date ? new Date(todo.due_date) : undefined,
        priority: todo.priority,
        category: todo.category || [],
      });
    }
  }, [todo]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title.trim()) {
      return;
    }
    onSubmit(formData);
  };

  const handleAddCategory = () => {
    if (categoryInput.trim() && !formData.category.includes(categoryInput.trim())) {
      setFormData({
        ...formData,
        category: [...formData.category, categoryInput.trim()],
      });
      setCategoryInput("");
    }
  };

  const handleRemoveCategory = (categoryToRemove: string) => {
    setFormData({
      ...formData,
      category: formData.category.filter((cat) => cat !== categoryToRemove),
    });
  };

  // AI 자연어 파싱 핸들러
  const handleAiParse = async () => {
    if (!aiInput.trim()) {
      setAiError("자연어로 할 일을 입력해주세요.");
      return;
    }

    setIsAiLoading(true);
    setAiError("");

    try {
      const response = await fetch("/api/todos/ai-parse", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ text: aiInput.trim() }),
      });

      if (!response.ok) {
        const errorData = await response.json();
        throw new Error(errorData.error || "파싱 중 오류가 발생했습니다.");
      }

      const parsedData = await response.json();

      // 날짜와 시간을 합쳐서 Date 객체 생성
      let dueDate: Date | undefined = undefined;
      if (parsedData.due_date) {
        const [year, month, day] = parsedData.due_date.split("-").map(Number);
        const [hours, minutes] = parsedData.due_time
          ? parsedData.due_time.split(":").map(Number)
          : [9, 0];
        dueDate = new Date(year, month - 1, day, hours, minutes);
      }

      // 폼 데이터 업데이트
      setFormData({
        title: parsedData.title || "",
        description: parsedData.description || "",
        due_date: dueDate,
        priority: parsedData.priority || "medium",
        category: parsedData.category || [],
      });

      // AI 입력 필드 초기화
      setAiInput("");
    } catch (error: any) {
      console.error("AI 파싱 오류:", error);
      setAiError(error.message || "할 일을 파싱하는 중 오류가 발생했습니다.");
    } finally {
      setIsAiLoading(false);
    }
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* AI 자연어 입력 섹션 (편집 모드가 아닐 때만 표시) */}
      {!todo && (
        <>
          <div className="space-y-2">
            <Label htmlFor="ai-input" className="flex items-center gap-2">
              <Sparkles className="size-4 text-primary" />
              AI로 할 일 생성
            </Label>
            <div className="space-y-2">
              <Textarea
                id="ai-input"
                value={aiInput}
                onChange={(e) => {
                  setAiInput(e.target.value);
                  setAiError("");
                }}
                placeholder="예: 내일 오후 3시까지 중요한 팀회의 준비하기"
                rows={2}
                className="transition-all duration-200"
                disabled={isAiLoading}
              />
              <Button
                type="button"
                onClick={handleAiParse}
                disabled={isAiLoading || !aiInput.trim()}
                className="w-full"
                variant="secondary"
              >
                {isAiLoading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    AI가 분석 중...
                  </>
                ) : (
                  <>
                    <Sparkles className="mr-2 size-4" />
                    AI로 자동 생성
                  </>
                )}
              </Button>
              {aiError && (
                <p className="text-sm text-destructive">{aiError}</p>
              )}
            </div>
          </div>
          <Separator />
        </>
      )}

      {/* 제목 */}
      <div className="space-y-2">
        <Label htmlFor="title">
          제목 <span className="text-destructive">*</span>
        </Label>
        <Input
          id="title"
          value={formData.title}
          onChange={(e) =>
            setFormData({ ...formData, title: e.target.value })
          }
          placeholder="할 일을 입력하세요"
          required
          className="transition-all duration-200"
        />
      </div>

      {/* 설명 */}
      <div className="space-y-2">
        <Label htmlFor="description">설명</Label>
        <Textarea
          id="description"
          value={formData.description}
          onChange={(e) =>
            setFormData({ ...formData, description: e.target.value })
          }
          placeholder="상세 설명을 입력하세요 (선택사항)"
          rows={3}
          className="transition-all duration-200"
        />
      </div>

      {/* 마감일 */}
      <div className="space-y-2">
        <Label>마감일</Label>
        <Popover open={isCalendarOpen} onOpenChange={setIsCalendarOpen}>
          <PopoverTrigger asChild>
            <Button
              variant="outline"
              className={cn(
                "w-full justify-start text-left font-normal",
                !formData.due_date && "text-muted-foreground"
              )}
            >
              <CalendarIcon className="mr-2 size-4" />
              {formData.due_date ? (
                format(new Date(formData.due_date), "yyyy년 M월 d일 (EEE)", {
                  locale: ko,
                })
              ) : (
                <span>마감일 선택 (선택사항)</span>
              )}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-auto p-0" align="start">
            <Calendar
              mode="single"
              selected={formData.due_date ? new Date(formData.due_date) : undefined}
              onSelect={(date) => {
                setFormData({ ...formData, due_date: date });
                setIsCalendarOpen(false);
              }}
              disabled={(date) => date < new Date(new Date().setHours(0, 0, 0, 0))}
              initialFocus
            />
          </PopoverContent>
        </Popover>
      </div>

      {/* 우선순위 */}
      <div className="space-y-2">
        <Label htmlFor="priority">우선순위</Label>
        <Select
          value={formData.priority}
          onValueChange={(value: TodoPriority) =>
            setFormData({ ...formData, priority: value })
          }
        >
          <SelectTrigger id="priority">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="high">높음</SelectItem>
            <SelectItem value="medium">보통</SelectItem>
            <SelectItem value="low">낮음</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {/* 카테고리 */}
      <div className="space-y-2">
        <Label htmlFor="category">카테고리</Label>
        <div className="flex gap-2">
          <Input
            id="category"
            value={categoryInput}
            onChange={(e) => setCategoryInput(e.target.value)}
            placeholder="카테고리 입력 후 Enter"
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                handleAddCategory();
              }
            }}
            className="transition-all duration-200"
          />
          <Button
            type="button"
            variant="outline"
            onClick={handleAddCategory}
            disabled={!categoryInput.trim()}
          >
            추가
          </Button>
        </div>
        {formData.category.length > 0 && (
          <div className="flex flex-wrap gap-2 mt-2">
            {formData.category.map((cat) => (
              <div
                key={cat}
                className="inline-flex items-center gap-1 rounded-full border bg-secondary px-3 py-1 text-sm"
              >
                <span>{cat}</span>
                <button
                  type="button"
                  onClick={() => handleRemoveCategory(cat)}
                  className="ml-1 text-muted-foreground hover:text-foreground transition-colors"
                  aria-label={`${cat} 카테고리 제거`}
                >
                  ×
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 버튼 */}
      <div className="flex gap-2 justify-end pt-4">
        {onCancel && (
          <Button type="button" variant="outline" onClick={onCancel}>
            취소
          </Button>
        )}
        <Button type="submit" className="transition-all duration-200">
          {todo ? "수정하기" : "추가하기"}
        </Button>
      </div>
    </form>
  );
};

export default TodoForm;

