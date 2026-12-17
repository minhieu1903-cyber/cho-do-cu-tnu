import { Injectable, InternalServerErrorException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { GoogleGenAI, Type, Schema } from '@google/genai';

@Injectable()
export class AiService {
  private ai: GoogleGenAI;
  private defaultModel = 'gemini-3.5-flash-lite';

  constructor(private configService: ConfigService) {
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');
    this.ai = new GoogleGenAI({ apiKey: apiKey || '' });
  }

  async analyzeProduct(
    file?: Express.Multer.File,
    hint?: { title?: string; condition?: string; notes?: string },
  ): Promise<any> {
    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      throw new InternalServerErrorException('GEMINI_API_KEY chưa được cấu hình trong hệ thống');
    }

    const contents: any[] = [];
    if (file && file.buffer) {
      contents.push({
        inlineData: {
          data: file.buffer.toString('base64'),
          mimeType: file.mimetype || 'image/jpeg',
        },
      });
    }

    contents.push(`Hãy phân tích đồ cũ sinh viên Thái Nguyên dựa trên ảnh (nếu có) và thông tin gợi ý sau:
- Tiêu đề gốc/Gợi ý: ${hint?.title || 'Không có'}
- Tình trạng thực tế người bán chọn: ${hint?.condition || 'Không có'}
- Ghi chú thêm: ${hint?.notes || 'Không có'}

BẮT BUỘC dùng Google Search tra cứu giá bán mới và cũ hiện tại tại thị trường Việt Nam (Thế Giới Di Động, CellphoneS, FPT Shop, Hanoilab, Chợ Tốt, Shopee...) theo đúng tên/cấu hình sản phẩm và ảnh.
TUYỆT ĐỐI KHÔNG tự ý giảm giá vô lý chỉ vì là sàn sinh viên. Tính giá đồ cũ hợp lý dựa trên giá thị trường vừa tìm được và tỷ lệ khấu hao thực tế theo tình trạng:
- Likenew 98–99%: còn khoảng 80–88% giá mới.
- Mới 90–95%: còn 70–80%.
- Đã qua sử dụng 80–85%: còn 55–68%.
- Cũ/trầy xước: còn 40–55%.
Nếu người bán không chọn tình trạng, hãy tự đánh giá khách quan dựa trên ảnh & ghi chú, KHÔNG mặc định 90% cho mọi món.

Đóng vai chuyên gia định giá và phân loại đồ cũ cho sinh viên tại cụm Đại học Thái Nguyên (ICTU, Sư phạm, Y Dược, Kinh tế, Nông Lâm, Kỹ thuật Công nghiệp...).
Bạn PHẢI TRẢ VỀ DUY NHẤT MỘT KHỐI JSON HỢP LỆ (không kèm markdown code blocks hay text ngoài JSON) với cấu trúc sau:
{
  "suggestedTitle": "Tiêu đề sản phẩm thu hút, rõ ràng cho sinh viên",
  "category": "Phải khớp chính xác 1 trong 6 danh mục: 'Giáo trình/Sách', 'Đồ phòng trọ', 'Bàn ghế', 'Xe đạp', 'Đồ điện tử', 'Thời trang'",
  "condition": "Tình trạng sản phẩm",
  "suggestedPrice": 0,
  "priceRange": {
    "min": 0,
    "max": 0
  },
  "description": "Mô tả chi tiết sản phẩm thân thiện với sinh viên",
  "reason": "Lý do định giá và phân loại danh mục theo thị trường Thái Nguyên",
  "referenceNewPrice": 0,
  "depreciationNote": "Giải thích ngắn gọn tỷ lệ khấu hao so với giá mới"
}`);

    let response: any;
    try {
      response = await this.ai.models.generateContent({
        model: modelName,
        contents: contents,
        config: {
          tools: [{ googleSearch: {} }],
          systemInstruction: "Bạn là trợ lý AI chuyên gia định giá và phân loại đồ cũ cho sàn thương mại điện tử sinh viên Đại học Thái Nguyên. Bắt buộc tra cứu Google Search để lấy giá thị trường thực tế tại Việt Nam. Chỉ trả về duy nhất một khối JSON hợp lệ.",
        },
      });
    } catch (searchErr: any) {
      try {
        response = await this.ai.models.generateContent({
          model: modelName,
          contents: contents,
          config: {
            systemInstruction: "Bạn là trợ lý AI chuyên gia định giá và phân loại đồ cũ cho sàn thương mại điện tử sinh viên Đại học Thái Nguyên. Chỉ trả về duy nhất một khối JSON hợp lệ.",
          },
        });
      } catch (fallbackErr: any) {
        throw new InternalServerErrorException(`Lỗi phân tích AI Gemini: ${fallbackErr.message}`);
      }
    }

    const text = response?.text;
    if (!text) {
      throw new Error('Không nhận được phản hồi từ mô hình AI');
    }

    let parsedData: any = {};
    try {
      const jsonMatch = text.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        parsedData = JSON.parse(jsonMatch[0]);
      } else {
        parsedData = JSON.parse(text);
      }
    } catch (parseErr: any) {
      parsedData = {
        suggestedTitle: hint?.title || 'Sản phẩm thanh lý',
        category: 'Đồ phòng trọ',
        condition: hint?.condition || 'Mới 90%',
        suggestedPrice: 100000,
        priceRange: { min: 80000, max: 150000 },
        description: text || 'Sản phẩm chất lượng cho sinh viên.',
        reason: 'Định giá tự động.',
        referenceNewPrice: null,
        depreciationNote: 'Định giá tham khảo.',
      };
    }

    const groundingChunks = response?.candidates?.[0]?.groundingMetadata?.groundingChunks;
    const marketSources: { title: string; url: string }[] = [];
    if (groundingChunks && Array.isArray(groundingChunks)) {
      for (const chunk of groundingChunks) {
        if (chunk.web && chunk.web.uri) {
          marketSources.push({
            title: chunk.web.title || chunk.web.uri,
            url: chunk.web.uri,
          });
          if (marketSources.length >= 4) break;
        }
      }
    }
    parsedData.marketSources = marketSources;

    return parsedData;
  }

  async verifyStudentCard(file: Express.Multer.File): Promise<any> {
    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      throw new InternalServerErrorException('GEMINI_API_KEY chưa được cấu hình trong hệ thống');
    }

    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        isValidStudentCard: { type: Type.BOOLEAN, description: "True nếu đây là thẻ sinh viên/học sinh hợp lệ, rõ ràng; false nếu không phải hoặc ảnh mờ/không hợp lệ" },
        fullName: { type: Type.STRING, description: "Họ và tên sinh viên đọc được trên thẻ" },
        studentId: { type: Type.STRING, description: "Mã số sinh viên (MSSV) đọc được trên thẻ" },
        university: { type: Type.STRING, description: "Tên trường đại học, chuẩn hóa theo các trường thuộc Đại học Thái Nguyên như ICTU (ĐH Công nghệ thông tin & Truyền thông), TNUE (ĐH Sư phạm), TUEE (ĐH Kỹ thuật Công nghiệp), TNUS (ĐH Khoa học), TUAF (ĐH Nông Lâm), TUMP (ĐH Y Dược), TUEBA (ĐH Kinh tế & Quản trị Kinh doanh), hoặc tên trường khác nếu ngoài TNU" },
        reason: { type: Type.STRING, description: "Lý do ngắn gọn bằng tiếng Việt giải thích kết quả xác thực thẻ" },
      },
      required: ["isValidStudentCard", "fullName", "studentId", "university", "reason"],
    };

    const contents: any[] = [];
    if (file && file.buffer) {
      contents.push({
        inlineData: {
          data: file.buffer.toString('base64'),
          mimeType: file.mimetype || 'image/jpeg',
        },
      });
    }

    contents.push(`Hãy kiểm tra và xác thực xem bức ảnh này có phải là thẻ sinh viên hợp lệ hay không. Đọc thông tin Họ tên, Mã sinh viên, Trường đại học (đặc biệt chú ý các trường thuộc Đại học Thái Nguyên như ICTU, TNUE, TUEE, TNUS, TUAF, TUMP, TUEBA...). Trả về kết quả JSON chuẩn theo schema yêu cầu.`);

    try {
      const response = await this.ai.models.generateContent({
        model: modelName,
        contents: contents,
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
          systemInstruction: "Bạn là chuyên gia xác thực thẻ sinh viên cho hệ thống sàn đồ cũ Đại học Thái Nguyên. Nhiệm vụ của bạn là kiểm tra xem ảnh gửi lên có phải thẻ sinh viên thật/hợp lệ không và trích xuất chính xác Họ tên, MSSV, Tên trường (chuẩn hóa mã trường TNU nếu thuộc ĐHTN).",
        },
      });

      const text = response.text;
      if (!text) {
        throw new Error('Không nhận được phản hồi từ mô hình AI');
      }

      return JSON.parse(text);
    } catch (error: any) {
      throw new InternalServerErrorException(`Lỗi xác thực thẻ sinh viên AI Gemini: ${error.message}`);
    }
  }

  async moderateListing(
    title: string,
    description: string,
    category: string,
    price: number,
  ): Promise<{ isSafe: boolean; status: 'approved' | 'flagged'; reason: string | null }> {
    const bannedKeywords = [
      'thi hộ',
      'làm hộ đồ án',
      'mua điểm',
      'vũ khí',
      'dao găm',
      'súng',
      'ma túy',
      'cần sa',
      'vape',
      'pod',
      'thuốc lá điện tử',
      'cá độ',
      'cờ bạc',
      'tài xỉu',
      'lừa đảo',
      'khiêu dâm',
    ];

    const contentToCheck = `${title} ${description} ${category}`.toLowerCase();
    for (const kw of bannedKeywords) {
      if (contentToCheck.includes(kw.toLowerCase())) {
        return {
          isSafe: false,
          status: 'flagged',
          reason: 'Phát hiện từ khóa hàng cấm/vi phạm quy chế sàn sinh viên TNU',
        };
      }
    }

    const modelName = this.configService.get<string>('GEMINI_MODEL') || this.defaultModel;
    const apiKey = this.configService.get<string>('GEMINI_API_KEY');

    if (!apiKey) {
      return { isSafe: true, status: 'approved', reason: null };
    }

    const schema: Schema = {
      type: Type.OBJECT,
      properties: {
        isSafe: { type: Type.BOOLEAN, description: "True nếu tin đăng an toàn, hợp lệ cho sinh viên; false nếu vi phạm quy định cộng đồng, hàng cấm hoặc spam/lừa đảo rõ ràng" },
        reason: { type: Type.STRING, description: "Lý do ngắn gọn nếu vi phạm, hoặc null nếu an toàn" },
      },
      required: ["isSafe", "reason"],
    };

    try {
      const prompt = `Kiểm duyệt tin đăng đồ cũ trên sàn sinh viên Thái Nguyên:
- Tiêu đề: ${title}
- Danh mục: ${category}
- Giá: ${price} VND
- Mô tả: ${description}

Hãy kiểm tra xem tin đăng này có vi phạm quy định cộng đồng sinh viên, bán hàng cấm, vũ khí, chất kích thích, dịch vụ gian lận (thi hộ, làm hộ đồ án...) hoặc lừa đảo / spam rõ ràng hay không. Trả về JSON theo schema.`;

      const response = await this.ai.models.generateContent({
        model: modelName,
        contents: [prompt],
        config: {
          responseMimeType: 'application/json',
          responseSchema: schema,
          systemInstruction: "Bạn là hệ thống kiểm duyệt nội dung tin đăng cho sàn thương mại điện tử sinh viên Đại học Thái Nguyên. Nhiệm vụ của bạn là phát hiện hàng cấm, dịch vụ gian lận học tập, lừa đảo hoặc vi phạm quy chế.",
        },
      });

      const text = response.text;
      if (!text) {
        return { isSafe: true, status: 'approved', reason: null };
      }

      const parsed = JSON.parse(text);
      const isSafe = !!parsed.isSafe;
      return {
        isSafe,
        status: isSafe ? 'approved' : 'flagged',
        reason: isSafe ? null : (parsed.reason || 'Vi phạm quy định cộng đồng sinh viên TNU'),
      };
    } catch (err: any) {
      return { isSafe: true, status: 'approved', reason: null };
    }
  }
}
