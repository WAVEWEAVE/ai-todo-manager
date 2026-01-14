"use client";

import { format } from "date-fns";
import { ko } from "date-fns/locale";
import { Calendar, Edit, Trash2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Todo } from "./types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

interface TodoCardProps {
  todo: Todo;
  onToggleComplete: (id: string) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (id: string) => void;
}

/**
 * 개별 할일을 표시하는 카드 컴포넌트
 */
const TodoCard = ({
  todo,
  onToggleComplete,
  onEdit,
  onDelete,
}: TodoCardProps) => {
  const isOverdue =
    todo.due_date &&
    !todo.completed &&
    new Date(todo.due_date) < new Date() &&
    new Date(todo.due_date).toDateString() !== new Date().toDateString();

  const priorityColors = {
    high: "bg-destructive/10 text-destructive border-destructive/20",
    medium: "bg-accent/10 text-accent-foreground border-accent/20",
    low: "bg-muted text-muted-foreground border-border",
  };

  const priorityLabels = {
    high: "높음",
    medium: "보통",
    low: "낮음",
  };

  return (
    <Card
      className={cn(
        "transition-all duration-200 hover:shadow-md",
        todo.completed && "opacity-60",
        isOverdue && "border-destructive/50"
      )}
    >
      <CardHeader>
        <div className="flex items-start gap-3">
          <Checkbox
            checked={todo.completed}
            onCheckedChange={() => onToggleComplete(todo.id)}
            className="mt-1 transition-transform duration-200 data-[state=checked]:scale-110"
            aria-label={todo.completed ? "완료 취소" : "완료"}
          />
          <div className="flex-1 min-w-0">
            <CardTitle
              className={cn(
                "text-lg font-semibold mb-1",
                todo.completed && "line-through text-muted-foreground"
              )}
            >
              {todo.title}
            </CardTitle>
            {todo.description && (
              <p
                className={cn(
                  "text-sm text-muted-foreground line-clamp-2",
                  todo.completed && "line-through"
                )}
              >
                {todo.description}
              </p>
            )}
          </div>
        </div>
      </CardHeader>

      <CardContent>
        <div className="flex flex-wrap items-center gap-2 mb-4">
          {/* 우선순위 배지 */}
          <Badge
            variant="outline"
            className={cn("text-xs", priorityColors[todo.priority])}
          >
            {priorityLabels[todo.priority]}
          </Badge>

          {/* 카테고리 배지들 */}
          {todo.category.length > 0 &&
            todo.category.map((cat) => (
              <Badge key={cat} variant="secondary" className="text-xs">
                {cat}
              </Badge>
            ))}

          {/* 지연 배지 */}
          {isOverdue && (
            <Badge variant="destructive" className="text-xs">
              지연됨
            </Badge>
          )}
        </div>

        {/* 마감일 */}
        {todo.due_date && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground mb-4">
            <Calendar className="size-4" />
            <span>
              {format(new Date(todo.due_date), "yyyy년 M월 d일 (EEE)", {
                locale: ko,
              })}
            </span>
          </div>
        )}

        {/* 액션 버튼들 */}
        <div className="flex items-center gap-2 pt-2 border-t">
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onEdit(todo)}
            className="flex-1"
          >
            <Edit className="size-4 mr-2" />
            수정
          </Button>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => onDelete(todo.id)}
            className="text-destructive hover:text-destructive hover:bg-destructive/10"
          >
            <Trash2 className="size-4 mr-2" />
            삭제
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default TodoCard;

