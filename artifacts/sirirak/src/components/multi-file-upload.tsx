import { useRef, useState } from "react";
import { Upload, X, File, Loader2, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface MultiFileUploadProps {
  value: string[];
  onChange: (paths: string[]) => void;
  max?: number;
  className?: string;
}

export function MultiFileUpload({ value, onChange, max = 5, className }: MultiFileUploadProps) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);

    if (file.size > 15 * 1024 * 1024) {
      setError("ขนาดไฟล์เกิน 15 MB กรุณาอัปโหลดไฟล์ใหม่");
      return;
    }
    const validTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!validTypes.includes(file.type)) {
      setError("ประเภทไฟล์ไม่ถูกต้อง รองรับเฉพาะ JPG, PNG, PDF");
      return;
    }

    setUploading(true);
    try {
      const reqRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: file.name, size: file.size, contentType: file.type }),
      });
      if (!reqRes.ok) throw new Error("ไม่สามารถขอสิทธิ์อัปโหลดได้");
      const { uploadURL, objectPath } = await reqRes.json();

      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: { "Content-Type": file.type },
      });
      if (!uploadRes.ok) throw new Error("การอัปโหลดล้มเหลว");

      onChange([...value, objectPath]);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "เกิดข้อผิดพลาดในการอัปโหลด");
    } finally {
      setUploading(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = (idx: number) => {
    onChange(value.filter((_, i) => i !== idx));
  };

  return (
    <div className={cn("space-y-3", className)}>
      {value.map((_, idx) => (
        <div key={idx} className="flex items-center justify-between p-3 bg-muted rounded-md border border-border">
          <div className="flex items-center gap-2 overflow-hidden">
            <File className="w-4 h-4 text-primary shrink-0" />
            <span className="text-sm text-muted-foreground truncate">สลิปที่ {idx + 1} — อัปโหลดสำเร็จ</span>
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            onClick={() => remove(idx)}
            className="text-destructive hover:text-destructive/90 hover:bg-destructive/10 shrink-0"
          >
            <X className="w-4 h-4" />
          </Button>
        </div>
      ))}

      {value.length < max && (
        <>
          <input
            type="file"
            ref={inputRef}
            onChange={handleFileChange}
            accept="image/jpeg,image/png,application/pdf"
            className="hidden"
            id="multi-file-upload-slip"
            disabled={uploading}
          />
          <label
            htmlFor="multi-file-upload-slip"
            className={cn(
              "flex flex-col items-center justify-center w-full h-28 border-2 border-dashed rounded-md cursor-pointer transition-colors",
              error
                ? "border-destructive bg-destructive/5"
                : "border-muted-foreground/25 bg-muted/50 hover:bg-muted"
            )}
          >
            <div className="flex flex-col items-center justify-center py-4">
              {uploading ? (
                <Loader2 className="w-7 h-7 mb-2 text-primary animate-spin" />
              ) : (
                <Plus className="w-7 h-7 mb-2 text-muted-foreground" />
              )}
              <p className="text-sm font-medium text-foreground">
                {uploading ? "กำลังอัปโหลด..." : `เพิ่มสลิป (${value.length}/${max})`}
              </p>
              <p className="text-xs text-muted-foreground mt-1">รองรับ JPG, PNG, PDF (สูงสุด 15 MB)</p>
            </div>
          </label>
        </>
      )}

      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
}
