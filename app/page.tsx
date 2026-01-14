"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  Sparkles,
  Search,
  LogOut,
  User,
  Filter,
  ArrowUpDown,
  Loader2,
} from "lucide-react";
import { Todo, TodoFormData, TodoPriority } from "@/components/todo/types";
import { TodoForm, TodoList, TodoAnalysis } from "@/components/todo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Card } from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * 메인 페이지 컴포넌트
 */
const HomePage = () => {
  const router = useRouter();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [editingTodo, setEditingTodo] = useState<Todo | undefined>(undefined);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | "completed" | "pending">("all");
  const [priorityFilter, setPriorityFilter] = useState<"all" | TodoPriority>("all");
  const [sortBy, setSortBy] = useState<"created_date" | "due_date" | "priority" | "title">("created_date");
  const [user, setUser] = useState<{ email: string; name: string } | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [isLoadingTodos, setIsLoadingTodos] = useState(true);
  const [error, setError] = useState("");

  // 사용자 정보 로드 및 인증 확인
  useEffect(() => {
    const loadUser = async () => {
      try {
        const supabase = createClient();
        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
        
        if (authError || !authUser) {
          router.push("/login");
          return;
        }

        // public.users 테이블에서 프로필 정보 가져오기
        const { data: profile, error: profileError } = await supabase
          .from("users")
          .select("email, name")
          .eq("id", authUser.id)
          .single();
        
        if (profileError && profileError.code !== "PGRST116") {
          console.error("프로필 로드 오류:", profileError);
        }
        
        setUser({
          email: profile?.email || authUser.email || "",
          name: profile?.name || authUser.email?.split("@")[0] || "사용자",
        });
      } catch (err) {
        console.error("사용자 정보 로드 오류:", err);
        setError("사용자 정보를 불러오는 중 오류가 발생했습니다.");
        router.push("/login");
      } finally {
        setIsLoadingUser(false);
      }
    };
    
    loadUser();
  }, [router]);

  // 할일 목록 로드
  const loadTodos = async () => {
    try {
      setIsLoadingTodos(true);
      const supabase = createClient();
      
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) {
        router.push("/login");
        return;
      }

      // 기본 쿼리: user_id로 필터링
      let query = supabase
        .from("todos")
        .select("*")
        .eq("user_id", authUser.id);

      // 검색 필터 (제목에 키워드 포함)
      if (searchQuery.trim()) {
        query = query.ilike("title", `%${searchQuery.trim()}%`);
      }

      // 상태 필터
      if (statusFilter === "completed") {
        query = query.eq("completed", true);
      } else if (statusFilter === "pending") {
        query = query.eq("completed", false);
      }

      // 우선순위 필터
      if (priorityFilter !== "all") {
        query = query.eq("priority", priorityFilter);
      }

      // 정렬
      switch (sortBy) {
        case "created_date":
          query = query.order("created_date", { ascending: false });
          break;
        case "due_date":
          query = query.order("due_date", { ascending: true, nullsFirst: false });
          break;
        case "priority":
          // 우선순위는 enum 순서대로 정렬 (high > medium > low)
          query = query.order("priority", { ascending: false });
          break;
        case "title":
          query = query.order("title", { ascending: true });
          break;
      }

      const { data, error: fetchError } = await query;

      if (fetchError) {
        if (fetchError.code === "PGRST301" || fetchError.message.includes("JWT")) {
          setError("인증이 만료되었습니다. 다시 로그인해주세요.");
          router.push("/login");
          return;
        }
        throw fetchError;
      }

      // 데이터 변환: Supabase 형식을 Todo 타입으로
      const transformedTodos: Todo[] = (data || []).map((item: any) => ({
        id: item.id,
        title: item.title,
        description: item.description || undefined,
        created_date: item.created_date,
        due_date: item.due_date || undefined,
        priority: item.priority as TodoPriority,
        category: item.category || [],
        completed: item.completed,
      }));

      setTodos(transformedTodos);
      setError("");
    } catch (err: any) {
      console.error("할일 목록 로드 오류:", err);
      if (err.message?.includes("network") || err.message?.includes("fetch")) {
        setError("네트워크 오류가 발생했습니다. 인터넷 연결을 확인해주세요.");
      } else {
        setError("할일 목록을 불러오는 중 오류가 발생했습니다.");
      }
    } finally {
      setIsLoadingTodos(false);
    }
  };

  // 사용자 정보 로드 후 할일 목록 로드
  useEffect(() => {
    if (!isLoadingUser && user) {
      loadTodos();
    }
  }, [isLoadingUser, user, searchQuery, statusFilter, priorityFilter, sortBy]);

  // 할일 추가
  const handleAddTodo = async (formData: TodoFormData) => {
    try {
      const supabase = createClient();
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      if (!authUser) {
        setError("로그인이 필요합니다.");
        router.push("/login");
        return;
      }

      const { data, error: insertError } = await supabase
        .from("todos")
        .insert({
          user_id: authUser.id,
          title: formData.title.trim(),
          description: formData.description?.trim() || null,
          due_date: formData.due_date || null,
          priority: formData.priority,
          category: formData.category || [],
          completed: false,
        })
        .select()
        .single();

      if (insertError) {
        if (insertError.code === "PGRST301" || insertError.message.includes("JWT")) {
          setError("인증이 만료되었습니다. 다시 로그인해주세요.");
          router.push("/login");
          return;
        }
        throw insertError;
      }

      // 목록 새로고침
      await loadTodos();
      setEditingTodo(undefined);
      setError("");
    } catch (err: any) {
      console.error("할일 추가 오류:", err);
      if (err.message?.includes("network") || err.message?.includes("fetch")) {
        setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
      } else {
        setError("할일 추가 중 오류가 발생했습니다.");
      }
    }
  };

  // 할일 수정
  const handleEditTodo = (todo: Todo) => {
    setEditingTodo(todo);
  };

  // 할일 업데이트
  const handleUpdateTodo = async (formData: TodoFormData) => {
    if (!editingTodo) return;

    try {
      const supabase = createClient();
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      if (!authUser) {
        setError("로그인이 필요합니다.");
        router.push("/login");
        return;
      }

      const { error: updateError } = await supabase
        .from("todos")
        .update({
          title: formData.title.trim(),
          description: formData.description?.trim() || null,
          due_date: formData.due_date || null,
          priority: formData.priority,
          category: formData.category || [],
        })
        .eq("id", editingTodo.id)
        .eq("user_id", authUser.id); // 본인 소유 확인

      if (updateError) {
        if (updateError.code === "PGRST301" || updateError.message.includes("JWT")) {
          setError("인증이 만료되었습니다. 다시 로그인해주세요.");
          router.push("/login");
          return;
        }
        if (updateError.code === "PGRST116") {
          setError("수정할 권한이 없습니다.");
          return;
        }
        throw updateError;
      }

      // 목록 새로고침
      await loadTodos();
      setEditingTodo(undefined);
      setError("");
    } catch (err: any) {
      console.error("할일 수정 오류:", err);
      if (err.message?.includes("network") || err.message?.includes("fetch")) {
        setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
      } else {
        setError("할일 수정 중 오류가 발생했습니다.");
      }
    }
  };

  // 할일 삭제
  const handleDeleteTodo = async (id: string) => {
    if (!confirm("정말 삭제하시겠습니까?")) {
      return;
    }

    try {
      const supabase = createClient();
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      if (!authUser) {
        setError("로그인이 필요합니다.");
        router.push("/login");
        return;
      }

      const { error: deleteError } = await supabase
        .from("todos")
        .delete()
        .eq("id", id)
        .eq("user_id", authUser.id); // 본인 소유 확인

      if (deleteError) {
        if (deleteError.code === "PGRST301" || deleteError.message.includes("JWT")) {
          setError("인증이 만료되었습니다. 다시 로그인해주세요.");
          router.push("/login");
          return;
        }
        if (deleteError.code === "PGRST116") {
          setError("삭제할 권한이 없습니다.");
          return;
        }
        throw deleteError;
      }

      // 목록 새로고침
      await loadTodos();
      setError("");
    } catch (err: any) {
      console.error("할일 삭제 오류:", err);
      if (err.message?.includes("network") || err.message?.includes("fetch")) {
        setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
      } else {
        setError("할일 삭제 중 오류가 발생했습니다.");
      }
    }
  };

  // 완료 상태 토글
  const handleToggleComplete = async (id: string) => {
    try {
      const supabase = createClient();
      const { data: { user: authUser } } = await supabase.auth.getUser();
      
      if (!authUser) {
        setError("로그인이 필요합니다.");
        router.push("/login");
        return;
      }

      const todo = todos.find((t) => t.id === id);
      if (!todo) return;

      const { error: updateError } = await supabase
        .from("todos")
        .update({ completed: !todo.completed })
        .eq("id", id)
        .eq("user_id", authUser.id); // 본인 소유 확인

      if (updateError) {
        if (updateError.code === "PGRST301" || updateError.message.includes("JWT")) {
          setError("인증이 만료되었습니다. 다시 로그인해주세요.");
          router.push("/login");
          return;
        }
        throw updateError;
      }

      // 목록 새로고침
      await loadTodos();
      setError("");
    } catch (err: any) {
      console.error("완료 상태 토글 오류:", err);
      if (err.message?.includes("network") || err.message?.includes("fetch")) {
        setError("네트워크 오류가 발생했습니다. 다시 시도해주세요.");
      } else {
        setError("상태 변경 중 오류가 발생했습니다.");
      }
    }
  };

  // 로그아웃
  const handleLogout = async () => {
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signOut();
      
      if (error) {
        console.error("로그아웃 오류:", error);
        setError("로그아웃 중 오류가 발생했습니다.");
        return;
      }
      
      setUser(null);
      router.push("/login");
      router.refresh();
    } catch (err) {
      console.error("로그아웃 오류:", err);
      setError("예상치 못한 오류가 발생했습니다.");
    }
  };

  // 폼 제출 핸들러
  const handleFormSubmit = (formData: TodoFormData) => {
    if (editingTodo) {
      handleUpdateTodo(formData);
    } else {
      handleAddTodo(formData);
    }
  };

  // 폼 취소 핸들러
  const handleFormCancel = () => {
    setEditingTodo(undefined);
  };

  // 로딩 중 또는 사용자 정보 없음
  if (isLoadingUser) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="flex flex-col items-center gap-2">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
          <p className="text-sm text-muted-foreground">로딩 중...</p>
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <header className="sticky top-0 z-50 w-full border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60">
        <div className="container flex h-16 items-center justify-between px-4">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-lg bg-primary/10">
              <Sparkles className="size-5 text-primary" />
            </div>
            <h1 className="text-xl font-bold text-foreground">AI 할 일 관리</h1>
          </div>

          <div className="flex items-center gap-4">
            {/* 사용자 정보 */}
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="ghost" className="flex items-center gap-2">
                  <Avatar className="size-8">
                    <AvatarFallback>
                      <User className="size-4" />
                    </AvatarFallback>
                  </Avatar>
                  <span className="hidden sm:inline-block text-sm">
                    {user.name}
                  </span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="w-56">
                <DropdownMenuLabel>
                  <div className="flex flex-col space-y-1">
                    <p className="text-sm font-medium">{user.name}</p>
                    <p className="text-xs text-muted-foreground">{user.email}</p>
                  </div>
                </DropdownMenuLabel>
                <DropdownMenuSeparator />
                <DropdownMenuItem onClick={handleLogout} className="text-destructive">
                  <LogOut className="mr-2 size-4" />
                  로그아웃
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </div>
      </header>

      <div className="container px-4 py-6 space-y-6">
        {/* 오류 메시지 */}
        {error && (
          <div
            className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20"
            role="alert"
          >
            {error}
          </div>
        )}

        {/* Toolbar */}
        <Card className="p-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* 검색창 */}
            <div className="flex-1 max-w-md">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                <Input
                  placeholder="할 일 검색..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            {/* 필터 및 정렬 */}
            <div className="flex flex-wrap items-center gap-2">
              {/* 상태 필터 */}
              <Select value={statusFilter} onValueChange={(value: any) => setStatusFilter(value)}>
                <SelectTrigger className="w-[140px]">
                  <Filter className="mr-2 size-4" />
                  <SelectValue placeholder="상태" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                  <SelectItem value="pending">미완료</SelectItem>
                  <SelectItem value="completed">완료</SelectItem>
                </SelectContent>
              </Select>

              {/* 우선순위 필터 */}
              <Select
                value={priorityFilter}
                onValueChange={(value: any) => setPriorityFilter(value)}
              >
                <SelectTrigger className="w-[140px]">
                  <SelectValue placeholder="우선순위" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">전체</SelectItem>
                  <SelectItem value="high">높음</SelectItem>
                  <SelectItem value="medium">보통</SelectItem>
                  <SelectItem value="low">낮음</SelectItem>
                </SelectContent>
              </Select>

              {/* 정렬 */}
              <Select value={sortBy} onValueChange={(value: any) => setSortBy(value)}>
                <SelectTrigger className="w-[140px]">
                  <ArrowUpDown className="mr-2 size-4" />
                  <SelectValue placeholder="정렬" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="created_date">생성일순</SelectItem>
                  <SelectItem value="due_date">마감일순</SelectItem>
                  <SelectItem value="priority">우선순위순</SelectItem>
                  <SelectItem value="title">제목순</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </Card>

        {/* AI 요약 및 분석 섹션 */}
        <TodoAnalysis todos={todos} />

        {/* Main Area */}
        <div className="grid gap-6 lg:grid-cols-[400px_1fr]">
          {/* 좌측: TodoForm */}
          <div className="lg:sticky lg:top-20 lg:h-fit">
            <Card className="p-6">
              <h2 className="text-lg font-semibold mb-4">
                {editingTodo ? "할 일 수정" : "새 할 일 추가"}
              </h2>
              <TodoForm
                todo={editingTodo}
                onSubmit={handleFormSubmit}
                onCancel={editingTodo ? handleFormCancel : undefined}
              />
            </Card>
          </div>

          {/* 우측: TodoList */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold">
                할 일 목록 {isLoadingTodos ? "(로딩 중...)" : `(${todos.length})`}
              </h2>
            </div>
            {isLoadingTodos ? (
              <div className="flex items-center justify-center py-12">
                <div className="flex flex-col items-center gap-2">
                  <Loader2 className="size-6 animate-spin text-muted-foreground" />
                  <p className="text-sm text-muted-foreground">할일 목록을 불러오는 중...</p>
                </div>
              </div>
            ) : (
              <TodoList
                todos={todos}
                onToggleComplete={handleToggleComplete}
                onEdit={handleEditTodo}
                onDelete={handleDeleteTodo}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default HomePage;
