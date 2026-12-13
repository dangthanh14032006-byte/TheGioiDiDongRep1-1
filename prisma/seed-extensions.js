const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

const BRANCHES = [
  {
    code: 'HN-THAIHA',
    name: 'KikiMobile Thái Hà - Đống Đa',
    region: 'MIEN_BAC',
    city: 'Hà Nội',
    district: 'Đống Đa',
    address: '115 Thái Hà, Trung Liệt, Đống Đa, Hà Nội',
    phone: '024.7300.1060',
    storeLocation: 'Kho Tổng Hà Nội',
  },
  {
    code: 'HN-CAUGIAY',
    name: 'KikiMobile Xuân Thủy - Cầu Giấy',
    region: 'MIEN_BAC',
    city: 'Hà Nội',
    district: 'Cầu Giấy',
    address: '268 Xuân Thủy, Dịch Vọng Hậu, Cầu Giấy, Hà Nội',
    phone: '024.7300.1061',
    storeLocation: 'Kho Tổng Hà Nội',
  },
  {
    code: 'HCM-Q1',
    name: 'KikiMobile Nguyễn Thị Minh Khai - Quận 1',
    region: 'MIEN_NAM',
    city: 'TP.HCM',
    district: 'Quận 1',
    address: '136 Nguyễn Thị Minh Khai, Phường 6, Quận 3, TP.HCM',
    phone: '028.7300.1060',
    storeLocation: 'Kho TP.HCM',
  },
  {
    code: 'HCM-THUDUC',
    name: 'KikiMobile Võ Văn Ngân - Thủ Đức',
    region: 'MIEN_NAM',
    city: 'TP.HCM',
    district: 'TP. Thủ Đức',
    address: '192 Võ Văn Ngân, Bình Thọ, Thủ Đức, TP.HCM',
    phone: '028.7300.1062',
    storeLocation: 'Kho TP.HCM',
  },
  {
    code: 'DN-HAICHAU',
    name: 'KikiMobile Nguyễn Văn Linh - Đà Nẵng',
    region: 'MIEN_TRUNG',
    city: 'Đà Nẵng',
    district: 'Hải Châu',
    address: '240 Nguyễn Văn Linh, Thạc Gián, Thanh Khê, Đà Nẵng',
    phone: '0236.7300.1060',
    storeLocation: 'Kho Đà Nẵng',
  },
  {
    code: 'CT-NINHKIEU',
    name: 'KikiMobile 30/4 - Cần Thơ',
    region: 'MIEN_NAM',
    city: 'Cần Thơ',
    district: 'Ninh Kiều',
    address: '108 Đường 30/4, An Phú, Ninh Kiều, Cần Thơ',
    phone: '0292.7300.1060',
    storeLocation: 'Kho Cần Thơ',
  },
];

const REGIONAL_PROMOS = [
  {
    region: 'MIEN_BAC',
    title: 'Ưu đãi Miền Bắc - Giảm thêm 500.000₫ tại Hà Nội',
    description: 'Áp dụng cho khách hàng nhận máy trực tiếp tại hệ thống KikiMobile Hà Nội & các tỉnh Miền Bắc.',
    discountAmount: 500000,
    promoCode: 'KIKIBAC500',
  },
  {
    region: 'MIEN_TRUNG',
    title: 'Ưu đãi Miền Trung - Tặng sạc nhanh & Giảm 400.000₫',
    description: 'Ưu đãi đặc biệt cho khách hàng khu vực Đà Nẵng - Miền Trung khi mua Online hoặc tại shop.',
    discountAmount: 400000,
    promoCode: 'KIKITRUNG400',
  },
  {
    region: 'MIEN_NAM',
    title: 'Ưu đãi Miền Nam - Giao hỏa tốc 2h & Giảm 500.000₫',
    description: 'Miễn phí giao siêu tốc 2 giờ tại TP.HCM, Cần Thơ và giảm ngay 500.000₫ đơn từ 15 triệu.',
    discountAmount: 500000,
    promoCode: 'KIKINAM500',
  },
];

const REVIEW_TEMPLATES = [
  { customerName: 'Nguyễn Minh Tuấn', rating: 5, comment: 'Máy cầm rất đầm tay, màn hình 120Hz mượt, pin dùng cả ngày thoải mái.', pros: 'Pin trâu, màn hình siêu mượt, giao hàng 2h', cons: 'Giá hơi cao nhưng xứng đáng' },
  { customerName: 'Trần Thị Hương', rating: 5, comment: 'Camera chụp đêm cực kỳ nét, màu sắc chân thực. Nhân viên chi nhánh tư vấn nhiệt tình.', pros: 'Camera đẹp, nhân viên nhiệt tình', cons: 'Không có củ sạc kèm hộp' },
  { customerName: 'Lê Hoàng Nam', rating: 4, comment: 'Chơi game Genshin Impact 60fps ổn định, máy hơi ấm nhẹ khi chơi lâu nhưng chấp nhận được.', pros: 'Hiệu năng mạnh, sạc nhanh', cons: 'Hơi ấm khi chơi game nặng liên tục' },
  { customerName: 'Phạm Quốc Bảo', rating: 5, comment: 'Mua trả góp 0% duyệt hồ sơ CCCD chỉ mất 10 phút là lấy máy về luôn, rất tiện.', pros: 'Trả góp 0% nhanh, máy chính hãng nguyên seal', cons: 'Chưa thấy điểm chê' },
  { customerName: 'Đỗ Ngọc Ánh', rating: 4, comment: 'Thiết kế đẹp, mỏng nhẹ, loa nghe to rõ. Rất hài lòng với dịch vụ bảo hành IMEI.', pros: 'Thiết kế sang trọng, bảo hành điện tử tiện lợi', cons: 'Pin ở mức khá, đủ dùng 1 ngày' },
];

async function main() {
  console.log('🔄 Đang nạp dữ liệu Chi nhánh, Khuyến mãi vùng & Đánh giá khách hàng...');

  for (const b of BRANCHES) {
    await prisma.storeBranch.upsert({
      where: { code: b.code },
      update: b,
      create: b,
    });
  }
  console.log(`✅ Đã nạp ${BRANCHES.length} chi nhánh trên 3 miền (Bắc - Trung - Nam).`);

  for (const p of REGIONAL_PROMOS) {
    await prisma.regionalPromotion.upsert({
      where: { promoCode: p.promoCode },
      update: p,
      create: p,
    });
  }
  console.log(`✅ Đã nạp ${REGIONAL_PROMOS.length} chương trình khuyến mãi theo khu vực.`);

  // Lấy 20 sản phẩm đầu tiên để gắn đánh giá thực tế
  const products = await prisma.product.findMany({ take: 20, select: { id: true, name: true } });
  const existingReviews = await prisma.productReview.count();
  if (existingReviews === 0 && products.length > 0) {
    const reviewsData = [];
    for (const prod of products) {
      for (const tpl of REVIEW_TEMPLATES) {
        reviewsData.push({
          productId: prod.id,
          customerName: tpl.customerName,
          rating: tpl.rating,
          comment: `[${prod.name}] ${tpl.comment}`,
          pros: tpl.pros,
          cons: tpl.cons,
          verifiedPurchase: true,
        });
      }
    }
    await prisma.productReview.createMany({ data: reviewsData });
    console.log(`✅ Đã nạp ${reviewsData.length} đánh giá khách hàng cho ${products.length} dòng máy.`);
  } else {
    console.log(`ℹ️ Đã có sẵn ${existingReviews} đánh giá trong CSDL.`);
  }
}

main()
  .catch((e) => {
    console.error('❌ Lỗi:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
