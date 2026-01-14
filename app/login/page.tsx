"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Mail, Lock, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";

/**
 * 로그인 페이지 컴포넌트
 */
const LoginPage = () => {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    try {
      const supabase = createClient();

      // Supabase 로그인
      const { data, error: signInError } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (signInError) {
        // Supabase 오류 메시지를 사용자 친화적으로 변환
        let errorMessage = "로그인에 실패했습니다. 이메일과 비밀번호를 확인해주세요.";
        
        if (signInError.message.includes("Invalid login") || 
            signInError.message.includes("Invalid credentials")) {
          errorMessage = "이메일 또는 비밀번호가 올바르지 않습니다.";
        } else if (signInError.message.includes("Email not confirmed") ||
                   signInError.message.includes("email not verified")) {
          errorMessage = "이메일 인증이 완료되지 않았습니다. 이메일을 확인해주세요.";
        } else if (signInError.message.includes("too many requests")) {
          errorMessage = "너무 많은 로그인 시도가 있었습니다. 잠시 후 다시 시도해주세요.";
        } else {
          errorMessage = signInError.message || errorMessage;
        }

        setError(errorMessage);
        setIsLoading(false);
        return;
      }

      // 로그인 성공 처리
      if (data.session) {
        router.push("/"); // 메인 페이지로 이동
      }
    } catch (err) {
      console.error("로그인 오류:", err);
      setError("예상치 못한 오류가 발생했습니다. 잠시 후 다시 시도해주세요.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-md space-y-8">
        {/* 로고 및 소개 섹션 */}
        <div className="text-center space-y-4">
          <div className="flex items-center justify-center gap-2 mb-2">
            <div className="p-2 rounded-lg bg-primary/10">
              <Sparkles className="size-6 text-primary" />
            </div>
            <h1 className="text-2xl font-bold text-foreground">AI가 도와주는 스마트한 할 일 관리</h1>
          </div>
          <p className="text-muted-foreground text-sm leading-relaxed">
            자연어로 할 일을 입력하면 구조화된 일정으로 자동 등록되고,
            <br />
            버튼 한 번으로 오늘과 이번 주의 업무를 AI가 요약해줍니다.
          </p>
        </div>

        {/* 로그인 카드 */}
        <Card className="transition-all duration-200 hover:shadow-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold">로그인</CardTitle>
            <CardDescription>
              계정에 로그인하여 할 일 관리를 시작하세요
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {/* 에러 메시지 */}
              {error && (
                <div
                  className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20"
                  role="alert"
                >
                  {error}
                </div>
              )}

              {/* 이메일 입력 */}
              <div className="space-y-2">
                <Label htmlFor="email">이메일</Label>
                <div className="relative">
                  <Mail className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="email"
                    type="email"
                    placeholder="your@email.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                    disabled={isLoading}
                    className="pl-9 transition-all duration-200"
                  />
                </div>
              </div>

              {/* 비밀번호 입력 */}
              <div className="space-y-2">
                <Label htmlFor="password">비밀번호</Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="비밀번호를 입력하세요"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                    className="pl-9 transition-all duration-200"
                  />
                </div>
              </div>

              {/* 로그인 버튼 */}
              <Button
                type="submit"
                className="w-full transition-all duration-200"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    로그인 중...
                  </>
                ) : (
                  "로그인"
                )}
              </Button>
            </CardContent>
          </form>

          {/* 회원가입 링크 */}
          <CardFooter className="flex flex-col space-y-4">
            <div className="text-center text-sm text-muted-foreground">
              계정이 없으신가요?{" "}
              <Link
                href="/signup"
                className="text-primary hover:underline font-medium transition-colors duration-200"
              >
                회원가입하기
              </Link>
            </div>
          </CardFooter>
        </Card>

        {/* 추가 안내 */}
        <p className="text-center text-xs text-muted-foreground">
          로그인하면 할 일을 적는 것만으로도 마음이 정리돼요.
          <br />
          지금부터 시작해볼까요?
        </p>
      </div>
    </div>
  );
};

export default LoginPage;

