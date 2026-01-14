-- ============================================
-- AI 할 일 관리 서비스 - Supabase 스키마
-- ============================================

-- 1. 우선순위 ENUM 타입 생성
CREATE TYPE priority_level AS ENUM ('high', 'medium', 'low');

-- ============================================
-- 2. users 테이블 생성 (사용자 프로필)
-- ============================================
CREATE TABLE public.users (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  name TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- users 테이블 인덱스
CREATE INDEX idx_users_email ON public.users(email);

-- users 테이블 updated_at 자동 업데이트 트리거
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER update_users_updated_at
  BEFORE UPDATE ON public.users
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 3. todos 테이블 생성 (할 일 관리)
-- ============================================
CREATE TABLE public.todos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL,
  description TEXT,
  created_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  due_date TIMESTAMPTZ,
  priority priority_level NOT NULL DEFAULT 'medium',
  category TEXT[] DEFAULT '{}',
  completed BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CONSTRAINT todos_title_not_empty CHECK (char_length(trim(title)) > 0)
);

-- todos 테이블 인덱스
CREATE INDEX idx_todos_user_id ON public.todos(user_id);
CREATE INDEX idx_todos_user_id_completed ON public.todos(user_id, completed);
CREATE INDEX idx_todos_due_date ON public.todos(due_date) WHERE due_date IS NOT NULL;
CREATE INDEX idx_todos_priority ON public.todos(priority);
CREATE INDEX idx_todos_created_date ON public.todos(created_date);

-- todos 테이블 updated_at 자동 업데이트 트리거
CREATE TRIGGER update_todos_updated_at
  BEFORE UPDATE ON public.todos
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

-- ============================================
-- 4. Row Level Security (RLS) 활성화
-- ============================================

-- users 테이블 RLS 활성화
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;

-- todos 테이블 RLS 활성화
ALTER TABLE public.todos ENABLE ROW LEVEL SECURITY;

-- ============================================
-- 5. RLS 정책 생성
-- ============================================

-- users 테이블 정책: 자신의 프로필만 조회 가능
CREATE POLICY "Users can view own profile"
  ON public.users
  FOR SELECT
  USING (auth.uid() = id);

-- users 테이블 정책: 자신의 프로필만 수정 가능
CREATE POLICY "Users can update own profile"
  ON public.users
  FOR UPDATE
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- users 테이블 정책: 자신의 프로필만 삽입 가능 (회원가입 시)
CREATE POLICY "Users can insert own profile"
  ON public.users
  FOR INSERT
  WITH CHECK (auth.uid() = id);

-- todos 테이블 정책: 자신의 할 일만 조회 가능
CREATE POLICY "Users can view own todos"
  ON public.todos
  FOR SELECT
  USING (auth.uid() = user_id);

-- todos 테이블 정책: 자신의 할 일만 생성 가능
CREATE POLICY "Users can insert own todos"
  ON public.todos
  FOR INSERT
  WITH CHECK (auth.uid() = user_id);

-- todos 테이블 정책: 자신의 할 일만 수정 가능
CREATE POLICY "Users can update own todos"
  ON public.todos
  FOR UPDATE
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);

-- todos 테이블 정책: 자신의 할 일만 삭제 가능
CREATE POLICY "Users can delete own todos"
  ON public.todos
  FOR DELETE
  USING (auth.uid() = user_id);

-- ============================================
-- 6. 사용자 프로필 자동 생성 함수 (회원가입 시)
-- ============================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- auth.users에 새 사용자 생성 시 트리거
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW
  EXECUTE FUNCTION public.handle_new_user();

-- ============================================
-- 7. 주석 추가 (문서화)
-- ============================================
COMMENT ON TABLE public.users IS '사용자 프로필 테이블 - auth.users와 1:1 관계';
COMMENT ON TABLE public.todos IS '할 일 관리 테이블 - 사용자별 할 일 저장';
COMMENT ON COLUMN public.todos.priority IS '할 일 우선순위: high, medium, low';
COMMENT ON COLUMN public.todos.category IS '할 일 카테고리 배열';
COMMENT ON COLUMN public.todos.completed IS '완료 여부';

-- ============================================
-- 완료
-- ============================================

