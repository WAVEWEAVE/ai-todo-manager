"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Sparkles, Mail, Lock, CheckCircle2, Loader2 } from "lucide-react";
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
 * 회원가입 페이지 컴포넌트
 */
const SignupPage = () => {
  const router = useRouter();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState("");
  const [successMessage, setSuccessMessage] = useState("");

  // 이메일 형식 유효성 검사
  const validateEmail = (email: string) => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      return "올바른 이메일 형식이 아닙니다.";
    }
    return null;
  };

  // 비밀번호 유효성 검사
  const validatePassword = (password: string) => {
    // 최소 6자 이상
    if (password.length < 6) {
      return "비밀번호는 최소 6자 이상이어야 합니다.";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMessage("");

    // 이름 유효성 검사
    if (!name.trim()) {
      setError("이름을 입력해주세요.");
      return;
    }

    // 이메일 유효성 검사
    const emailError = validateEmail(email);
    if (emailError) {
      setError(emailError);
      return;
    }

    // 비밀번호 유효성 검사
    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    // 비밀번호 확인 검사
    if (password !== confirmPassword) {
      setError("비밀번호가 일치하지 않습니다.");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createClient();

      // Supabase 회원가입
      const { data, error: signUpError } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            name: name.trim(),
          },
          emailRedirectTo: `${window.location.origin}/`,
        },
      });

      if (signUpError) {
        // Supabase 오류 메시지를 사용자 친화적으로 변환
        let errorMessage = "회원가입에 실패했습니다. 다시 시도해주세요.";
        
        if (signUpError.message.includes("already registered") || 
            signUpError.message.includes("already exists")) {
          errorMessage = "이미 등록된 이메일입니다. 로그인해주세요.";
        } else if (signUpError.message.includes("Password")) {
          errorMessage = "비밀번호가 너무 짧습니다. 최소 6자 이상 입력해주세요.";
        } else if (signUpError.message.includes("email")) {
          errorMessage = "올바른 이메일 형식이 아닙니다.";
        } else {
          errorMessage = signUpError.message || errorMessage;
        }

        setError(errorMessage);
        setIsLoading(false);
        return;
      }

      // 회원가입 성공 처리
      if (data.user) {
        // 이메일 확인이 필요한 경우
        if (data.user.email && !data.session) {
          setSuccessMessage(
            "회원가입이 완료되었습니다! 이메일을 확인하여 계정을 활성화해주세요."
          );
          // 3초 후 로그인 페이지로 이동
          setTimeout(() => {
            router.push("/login");
          }, 3000);
        } else if (data.session) {
          // 즉시 세션이 생성된 경우 (이메일 확인 불필요)
          router.push("/");
        }
      }
    } catch (err) {
      console.error("회원가입 오류:", err);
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

        {/* 회원가입 카드 */}
        <Card className="transition-all duration-200 hover:shadow-md">
          <CardHeader className="space-y-1">
            <CardTitle className="text-xl font-semibold">회원가입</CardTitle>
            <CardDescription>
              새 계정을 만들어 할 일 관리를 시작하세요
            </CardDescription>
          </CardHeader>
          <form onSubmit={handleSubmit}>
            <CardContent className="space-y-4">
              {/* 성공 메시지 */}
              {successMessage && (
                <div
                  className="p-3 rounded-md bg-green-50 dark:bg-green-950/20 text-green-700 dark:text-green-400 text-sm border border-green-200 dark:border-green-800"
                  role="alert"
                >
                  {successMessage}
                </div>
              )}

              {/* 에러 메시지 */}
              {error && (
                <div
                  className="p-3 rounded-md bg-destructive/10 text-destructive text-sm border border-destructive/20"
                  role="alert"
                >
                  {error}
                </div>
              )}

              {/* 이름 입력 */}
              <div className="space-y-2">
                <Label htmlFor="name">
                  이름 <span className="text-destructive">*</span>
                </Label>
                <Input
                  id="name"
                  type="text"
                  placeholder="이름을 입력하세요"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  required
                  disabled={isLoading}
                  className="transition-all duration-200"
                />
              </div>

              {/* 이메일 입력 */}
              <div className="space-y-2">
                <Label htmlFor="email">
                  이메일 <span className="text-destructive">*</span>
                </Label>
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
                <Label htmlFor="password">
                  비밀번호 <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="password"
                    type="password"
                    placeholder="최소 6자 이상"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    required
                    disabled={isLoading}
                    className="pl-9 transition-all duration-200"
                  />
                </div>
                <p className="text-xs text-muted-foreground">
                  비밀번호는 최소 6자 이상이어야 합니다.
                </p>
              </div>

              {/* 비밀번호 확인 입력 */}
              <div className="space-y-2">
                <Label htmlFor="confirmPassword">
                  비밀번호 확인 <span className="text-destructive">*</span>
                </Label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 size-4 text-muted-foreground" />
                  <Input
                    id="confirmPassword"
                    type="password"
                    placeholder="비밀번호를 다시 입력하세요"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    required
                    disabled={isLoading}
                    className={cn(
                      "pl-9 transition-all duration-200",
                      confirmPassword &&
                        password === confirmPassword &&
                        password.length >= 6 &&
                        "border-green-500 dark:border-green-400"
                    )}
                  />
                  {confirmPassword &&
                    password === confirmPassword &&
                    password.length >= 6 && (
                      <CheckCircle2 className="absolute right-3 top-1/2 -translate-y-1/2 size-4 text-green-500 dark:text-green-400" />
                    )}
                </div>
              </div>

              {/* 회원가입 버튼 */}
              <Button
                type="submit"
                className="w-full transition-all duration-200"
                disabled={isLoading}
              >
                {isLoading ? (
                  <>
                    <Loader2 className="mr-2 size-4 animate-spin" />
                    가입 중...
                  </>
                ) : (
                  "회원가입"
                )}
              </Button>
            </CardContent>
          </form>

          {/* 로그인 링크 */}
          <CardFooter className="flex flex-col space-y-4">
            <div className="text-center text-sm text-muted-foreground">
              이미 계정이 있으신가요?{" "}
              <Link
                href="/login"
                className="text-primary hover:underline font-medium transition-colors duration-200"
              >
                로그인하기
              </Link>
            </div>
          </CardFooter>
        </Card>

        {/* 추가 안내 */}
        <p className="text-center text-xs text-muted-foreground">
          할 일을 적는 것만으로도 마음이 정리돼요.
          <br />
          지금부터 시작해볼까요?
        </p>
      </div>
    </div>
  );
};

export default SignupPage;

