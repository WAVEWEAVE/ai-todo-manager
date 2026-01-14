"use client";

import { Todo } from "./types";
import TodoCard from "./TodoCard";
import { Empty, EmptyHeader, EmptyTitle, EmptyDescription } from "@/components/ui/empty";

interface TodoListProps {
  todos: Todo[];
  onToggleComplete: (id: string) => void;
  onEdit: (todo: Todo) => void;
  onDelete: (id: string) => void;
}

/**
 * 할일 목록을 표시하는 컴포넌트
 */
const TodoList = ({
  todos,
  onToggleComplete,
  onEdit,
  onDelete,
}: TodoListProps) => {
  if (todos.length === 0) {
    return (
      <Empty>
        <EmptyHeader>
          <EmptyTitle>할 일이 없어요</EmptyTitle>
          <EmptyDescription>
            오늘은 아직 아무 작업이 없어요. 차분하게 하루를 시작해보세요 :)
          </EmptyDescription>
        </EmptyHeader>
      </Empty>
    );
  }

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {todos.map((todo) => (
        <TodoCard
          key={todo.id}
          todo={todo}
          onToggleComplete={onToggleComplete}
          onEdit={onEdit}
          onDelete={onDelete}
        />
      ))}
    </div>
  );
};

export default TodoList;

