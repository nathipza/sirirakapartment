import { useState, useRef } from "react";
import { Upload, X, File, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface FileUploadProps {
  onUploadSuccess: (path: string) => void;
  onRemove: () => void;
  value?: string | null;
  label: string;
  accept?: string;
  className?: string;
}

export function FileUpload({
  onUploadSuccess,
  onRemove,
  value,
  label,
  accept = "image/jpeg,image/png,application/pdf",
  className,
}: FileUploadProps) {
  const [isUploading, setIsUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    // Reset state
    setError(null);
    setIsUploading(true);

    // Validate size (15 MB = 15 * 1024 * 1024 bytes)
    if (file.size > 15 * 1024 * 1024) {
      setError("ขนาดไฟล์เกิน 15 MB กรุณาอัปโหลดไฟล์ใหม่");
      setIsUploading(false);
      return;
    }

    // Validate type roughly
    const validTypes = ["image/jpeg", "image/png", "application/pdf"];
    if (!validTypes.includes(file.type)) {
      setError("ประเภทไฟล์ไม่ถูกต้อง รองรับเฉพาะ JPG, JPEG, PNG, PDF");
      setIsUploading(false);
      return;
    }

    try {
      // 1. Request presigned URL
      const reqRes = await fetch("/api/storage/uploads/request-url", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: file.name,
          size: file.size,
          contentType: file.type,
        }),
      });

      if (!reqRes.ok) {
        throw new Error("ไม่สามารถขอสิทธิ์อัปโหลดได้");
      }

      const { uploadURL, objectPath } = await reqRes.json();

      // 2. Upload file to presigned URL
      const uploadRes = await fetch(uploadURL, {
        method: "PUT",
        body: file,
        headers: {
          "Content-Type": file.type,
        },
      });

      if (!uploadRes.ok) {
        throw new Error("การอัปโหลดล้มเหลว");
      }

      onUploadSuccess(objectPath);
    } catch (err: any) {
      console.error("Upload error:", err);
      setError(err.message || "เกิดข้อผิดพลาดในการอัปโหลด");
    } finally {
      setIsUploading(false);
      // reset file input
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  return (
    <div className={cn("space-y-2", className)}>
      <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center">
        {value ? (
          <div className="flex items-center justify-between w-full p-3 bg-muted rounded-md border border-border">
            <div className="flex items-center gap-2 overflow-hidden">
              <File className="w-5 h-5 text-primary shrink-0" />
              <span className="text-sm truncate text-muted-foreground">
                อัปโหลดสำเร็จ
              </span>
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              onClick={onRemove}
              className="text-destructive hover:text-destructive/90 hover:bg-destructive/10"
              title="ลบไฟล์"
            >
              <X className="w-4 h-4" />
            </Button>
          </div>
        ) : (
          <div className="w-full">
            <input
              type="file"
              ref={fileInputRef}
              onChange={handleFileChange}
              accept={accept}
              className="hidden"
              id={`file-upload-${label}`}
              disabled={isUploading}
            />
            <label
              htmlFor={`file-upload-${label}`}
              className={cn(
                "flex flex-col items-center justify-center w-full h-32 border-2 border-dashed rounded-md cursor-pointer transition-colors",
                error ? "border-destructive bg-destructive/5" : "border-muted-foreground/25 bg-muted/50 hover:bg-muted"
              )}
            >
              <div className="flex flex-col items-center justify-center pt-5 pb-6">
                {isUploading ? (
                  <Loader2 className="w-8 h-8 mb-2 text-primary animate-spin" />
                ) : (
                  <Upload className="w-8 h-8 mb-2 text-muted-foreground" />
                )}
                <p className="mb-2 text-sm font-medium text-foreground">
                  {isUploading ? "กำลังอัปโหลด..." : label}
                </p>
                <p className="text-xs text-muted-foreground text-center px-4">
                  รองรับ JPG, PNG, PDF (สูงสุด 15 MB)
                </p>
              </div>
            </label>
          </div>
        )}
      </div>
      {error && <p className="text-sm font-medium text-destructive">{error}</p>}
    </div>
  );
}
