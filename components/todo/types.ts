/**
 * 할일 우선순위 타입
 */
export type TodoPriority = "high" | "medium" | "low";

/**
 * 할일 데이터 타입
 */
export interface Todo {
  id: string;
  title: string;
  description?: string;
  created_date: Date | string;
  due_date?: Date | string;
  priority: TodoPriority;
  category: string[];
  completed: boolean;
}

/**
 * 할일 폼 데이터 타입
 */
export interface TodoFormData {
  title: string;
  description?: string;
  due_date?: Date | string;
  priority: TodoPriority;
  category: string[];
}

