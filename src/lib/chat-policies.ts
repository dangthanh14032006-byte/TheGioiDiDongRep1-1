/** Các thông tin cửa hàng có thể đối chiếu trên website KikiMobile.
 * Giá trị null nghĩa là hệ thống chưa có điều kiện được xác nhận cho mục đó.
 */
export const CHAT_POLICIES = {
  shipping: {
    source: '/',
    display: 'Trang chủ giới thiệu giao hàng nhanh 2 giờ tại khu vực áp dụng và miễn phí cho đơn từ 500.000đ.',
    exactArrival: null,
    inspectBeforePayment: null,
  },
  tradeIn: {
    source: '/',
    display: 'Trang chủ giới thiệu chương trình thu cũ đổi mới cho iPhone 16 Pro Max với mức trợ giá tối đa 3 triệu đồng.',
    valuation: null,
  },
  installment: {
    source: '/tra-gop',
    documents: 'Trang trả góp ghi cần CCCD gắn chip và không giữ giấy tờ gốc.',
    confirmedInterestAndFees: null,
  },
  dataTransfer: {
    storeAssistance: null,
  },
  authenticity: {
    source: '/',
    display: 'Website giới thiệu sản phẩm chính hãng và tra cứu bảo hành theo IMEI.',
    boxContentsByModel: null,
  },
  accessoryBundle: {
    confirmedDiscount: null,
  },
  support: {
    source: 'Footer',
    salesHotline: '1800.1060',
    salesHours: '7:30 - 22:00',
    complaintHotline: '1800.1062',
    complaintHours: '8:00 - 21:30',
    warrantyHotline: '1800.1064',
    warrantyHours: '8:00 - 21:00',
  },
} as const;
