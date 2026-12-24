import { canWriteToSpace } from "@/lib/authorization-policy";
import { getCurrentContext } from "@/lib/current-context";
import { countExpenseDocuments, listExpenseDocuments, MAX_EXPENSE_DOCUMENTS, uploadExpenseDocument } from "@/lib/expense-documents";
import { getExpenseForSpace } from "@/lib/expenses";
import { detectImageType } from "@/lib/image-type";

const uuidPattern = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MAX_BYTES = 10 * 1024 * 1024;
const DOCUMENT_TYPES = new Set(["Hóa đơn", "Ảnh chuyển khoản", "Khác"]);
const notFound = () => Response.json({ message: "Không tìm thấy khoản chi." }, { status: 404 });

export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  const { id } = await params;
  if (!uuidPattern.test(id) || !await getExpenseForSpace(id, context.space.id)) return notFound();
  return Response.json({ data: await listExpenseDocuments(id) });
}

export async function POST(request: Request, { params }: { params: Promise<{ id: string }> }) {
  const context = await getCurrentContext();
  if (!context) return Response.json({ message: "Bạn cần đăng nhập." }, { status: 401 });
  if (!canWriteToSpace(context.role)) return Response.json({ message: "Bạn không có quyền sửa khoản chi." }, { status: 403 });
  const { id } = await params;
  if (!uuidPattern.test(id) || !await getExpenseForSpace(id, context.space.id)) return notFound();
  if (await countExpenseDocuments(id) >= MAX_EXPENSE_DOCUMENTS) {
    return Response.json({ message: `Mỗi khoản chi giữ tối đa ${MAX_EXPENSE_DOCUMENTS} ảnh.` }, { status: 400 });
  }

  let formData: FormData;
  try { formData = await request.formData(); } catch {
    return Response.json({ message: "Dữ liệu tải lên không hợp lệ." }, { status: 400 });
  }
  const file = formData.get("file");
  const documentType = String(formData.get("documentType") ?? "Hóa đơn");
  if (!(file instanceof File) || file.size === 0) return Response.json({ message: "Bạn chưa chọn tệp." }, { status: 400 });
  if (file.size > MAX_BYTES) return Response.json({ message: "Tệp không được lớn hơn 10 MB." }, { status: 400 });
  if (!DOCUMENT_TYPES.has(documentType)) return Response.json({ message: "Loại ảnh chưa hợp lệ." }, { status: 400 });
  const buffer = Buffer.from(await file.arrayBuffer());
  const mimeType = detectImageType(buffer) ?? (buffer.subarray(0, 5).toString("latin1") === "%PDF-" ? "application/pdf" : null);
  if (!mimeType) return Response.json({ message: "Chỉ hỗ trợ ảnh JPEG, PNG, WebP hoặc tệp PDF." }, { status: 400 });

  try {
    const document = await uploadExpenseDocument({
      spaceId: context.space.id, transactionId: id, userId: context.session.user.id,
      documentType, fileName: file.name || `hoa-don.${mimeType.split("/")[1]}`, mimeType, buffer,
    });
    return Response.json({ data: document }, { status: 201 });
  } catch (error) {
    console.error("Không lưu được ảnh hóa đơn.", error);
    return Response.json({ message: "Không tải được ảnh lên. Khoản chi vẫn đã được lưu." }, { status: 502 });
  }
}
