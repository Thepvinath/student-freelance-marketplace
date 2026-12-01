-- =====================================================================
-- Student Freelance Marketplace – Sprint 6: chi tiết tin tuyển dụng
-- Chuyên đề tốt nghiệp 2 – Van Lang University
--
-- Chạy SAU sprint5-demo-jobs.sql. An toàn khi chạy lại nhiều lần:
--   * Chỉ THÊM cột (kiểm tra information_schema trước), KHÔNG có DROP,
--     không xóa dòng nào.
--   * Chỉ điền dữ liệu cho tin chưa có (requirements IS NULL,
--     application_deadline IS NULL), không ghi đè nội dung đã sửa.
--
-- Nội dung:
--   1. Thêm 4 cột vào job_posts:
--        requirements          – Yêu cầu ứng viên
--        benefits              – Quyền lợi
--        vacancies             – Số lượng cần tuyển
--        application_deadline  – Hạn nộp hồ sơ
--   2. Tách mô tả của 47 tin demo thành Mô tả / Yêu cầu / Quyền lợi.
--   3. Tin do nhà tuyển dụng tự đăng có sẵn các đề mục "Yêu cầu:" và
--      "Quyền lợi:" trong mô tả → tách đúng nội dung đó ra 3 cột,
--      không thêm bớt chữ nào.
--   4. Hạn nộp cho tin cũ = ngày đăng + 30 ngày.
--   5. Địa chỉ cũ "Quận ..." → phường mới sau sắp xếp đơn vị hành
--      chính 2025 (ví dụ "Quận 1, TP. Hồ Chí Minh" → "Phường Sài Gòn,
--      TP. Hồ Chí Minh"); "P.An Hội Tây" → "Phường An Hội Tây".
-- =====================================================================

USE `student_freelance_marketplace`;
SET NAMES utf8mb4;

-- ---------------------------------------------------------------------
-- 1. Thêm cột (bỏ qua nếu đã có)
-- ---------------------------------------------------------------------
SET @has = (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'job_posts' AND COLUMN_NAME = 'requirements');
SET @sql = IF(@has = 0,
  'ALTER TABLE `job_posts` ADD COLUMN `requirements` text COLLATE utf8mb4_unicode_ci NULL AFTER `description`',
  'SELECT ''requirements đã có, bỏ qua'' AS ghi_chu');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has = (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'job_posts' AND COLUMN_NAME = 'benefits');
SET @sql = IF(@has = 0,
  'ALTER TABLE `job_posts` ADD COLUMN `benefits` text COLLATE utf8mb4_unicode_ci NULL AFTER `requirements`',
  'SELECT ''benefits đã có, bỏ qua'' AS ghi_chu');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has = (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'job_posts' AND COLUMN_NAME = 'vacancies');
SET @sql = IF(@has = 0,
  'ALTER TABLE `job_posts` ADD COLUMN `vacancies` int NULL AFTER `benefits`',
  'SELECT ''vacancies đã có, bỏ qua'' AS ghi_chu');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @has = (SELECT COUNT(*) FROM information_schema.COLUMNS
            WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'job_posts' AND COLUMN_NAME = 'application_deadline');
SET @sql = IF(@has = 0,
  'ALTER TABLE `job_posts` ADD COLUMN `application_deadline` date NULL AFTER `employment_type`',
  'SELECT ''application_deadline đã có, bỏ qua'' AS ghi_chu');
PREPARE stmt FROM @sql; EXECUTE stmt; DEALLOCATE PREPARE stmt;

SET @old_safe_updates = @@SQL_SAFE_UPDATES;
SET SQL_SAFE_UPDATES = 0;

-- ---------------------------------------------------------------------
-- 2. Nội dung 47 tin demo (khớp theo email nhà tuyển dụng + tên tin)
--    Bảng tạm chỉ tồn tại trong phiên chạy script này.
-- ---------------------------------------------------------------------
DROP TEMPORARY TABLE IF EXISTS tmp_job_text;
CREATE TEMPORARY TABLE tmp_job_text (
  email varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  title varchar(200) COLLATE utf8mb4_unicode_ci NOT NULL,
  description text COLLATE utf8mb4_unicode_ci NOT NULL,
  requirements text COLLATE utf8mb4_unicode_ci NOT NULL,
  benefits text COLLATE utf8mb4_unicode_ci NOT NULL,
  vacancies int NOT NULL
) DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

INSERT INTO tmp_job_text (email, title, description, requirements, benefits, vacancies) VALUES
-- Cà phê Sông Mây
('songmay.demo@example.com', 'Phục vụ quán cà phê ca tối',
 'Đón khách, ghi món và phục vụ đồ uống tại bàn.\nDọn bàn, giữ quầy và khu vực khách ngồi sạch sẽ.',
 'Sinh viên làm được tối thiểu 4 buổi/tuần.\nNhanh nhẹn, thân thiện, chưa có kinh nghiệm sẽ được hướng dẫn.',
 'Được đào tạo trong tuần đầu.\nThù lao tính theo giờ, trả vào cuối tháng.\nĐồ uống miễn phí trong ca.', 3),
('songmay.demo@example.com', 'Pha chế part-time cuối tuần',
 'Pha chế cà phê, trà trái cây theo công thức của quán.\nKiểm tra nguyên liệu và vệ sinh quầy pha chế sau ca.',
 'Làm được thứ Bảy và Chủ nhật.\nƯu tiên ứng viên đã từng pha chế.',
 'Thù lao tính theo giờ.\nĐược học thêm công thức đồ uống mới của quán.', 2),
('songmay.demo@example.com', 'Thu ngân ca sáng',
 'Tính tiền, quản lý hóa đơn trên máy POS.\nHỗ trợ sắp xếp hàng hóa tại quầy.',
 'Cẩn thận, trung thực, tính toán nhanh.\nĐi làm đúng giờ ca sáng.',
 'Thù lao tính theo giờ.\nĐược hướng dẫn sử dụng phần mềm bán hàng.', 1),
('songmay.demo@example.com', 'Phục vụ quán cà phê ca chiều',
 'Phục vụ đồ uống và dọn bàn giờ tan tầm.\nHỗ trợ pha chế khi quán đông khách.',
 'Phù hợp sinh viên học buổi sáng.\nLàm được từ thứ Hai đến thứ Sáu.',
 'Thù lao tính theo giờ.\nĐồ uống miễn phí trong ca.', 2),
('songmay.demo@example.com', 'Quản lý ca quán cà phê',
 'Điều phối nhân viên ca ngày, phân công vị trí.\nKiểm kho, chốt doanh thu và báo cáo cuối ca.',
 'Sinh viên năm cuối hoặc đã tốt nghiệp.\nCó kinh nghiệm làm F&B từ 6 tháng là lợi thế.',
 'Lương tháng, xét tăng lương sau 3 tháng.\nĐóng bảo hiểm theo quy định.', 1),
('songmay.demo@example.com', 'Nhân viên bán bánh mì buổi sáng',
 'Bán bánh mì và cà phê mang đi tại quầy.\nThu tiền và dọn quầy sau ca.',
 'Dậy sớm, đi làm đúng giờ.\nVui vẻ khi giao tiếp với khách.',
 'Thù lao tính theo giờ.\nĂn sáng miễn phí tại quầy.', 2),
('songmay.demo@example.com', 'Phục vụ cơm trưa văn phòng',
 'Phục vụ và dọn bàn giờ cao điểm buổi trưa.\nHỗ trợ chuẩn bị khay cơm cho khách đặt trước.',
 'Rảnh khung giờ trưa các ngày trong tuần.\nNhanh nhẹn, chịu được áp lực giờ cao điểm.',
 'Thù lao tính theo giờ.\nĐược ăn trưa miễn phí.', 3),
('songmay.demo@example.com', 'Giao cơm trưa bằng xe máy',
 'Giao suất cơm trưa cho văn phòng trong bán kính 3 km.\nXác nhận đơn và thu tiền khi giao.',
 'Có xe máy và bằng lái A1.\nThông thạo đường khu vực Ninh Kiều.',
 'Thù lao tính theo giờ.\nHỗ trợ tiền xăng.', 2),
('songmay.demo@example.com', 'Pha chế trà sữa ca tối',
 'Pha chế trà sữa theo công thức có sẵn.\nĐóng gói đơn mang đi và đơn giao hàng.',
 'Làm được ca tối, ít nhất 3 buổi/tuần.\nKhông yêu cầu kinh nghiệm.',
 'Được đào tạo 3 ngày đầu.\nThù lao tính theo giờ.', 2),
-- Trung tâm Gia sư Ánh Dương
('anhduong.demo@example.com', 'Gia sư Toán lớp 9',
 'Kèm Toán cho học sinh lớp 9 ôn thi vào lớp 10 tại nhà học sinh.\nMỗi buổi 2 giờ, theo dõi và báo tiến độ cho phụ huynh.',
 'Sinh viên khối ngành Sư phạm, Kỹ thuật hoặc Kinh tế.\nĐiểm thi Toán THPT từ 8 trở lên.',
 'Thù lao tính theo buổi 2 giờ.\nTrung tâm hỗ trợ tài liệu ôn thi.', 2),
('anhduong.demo@example.com', 'Trợ giảng tiếng Anh thiếu nhi',
 'Hỗ trợ giáo viên chính trong lớp tiếng Anh 6–10 tuổi.\nĐiểm danh, tổ chức trò chơi và chấm bài tập về nhà.',
 'Phát âm tiếng Anh rõ ràng.\nKiên nhẫn, yêu trẻ em.',
 'Thù lao tính theo buổi.\nĐược dự giờ giáo viên bản ngữ.', 2),
('anhduong.demo@example.com', 'Cộng tác viên nhập liệu',
 'Nhập điểm và thông tin học viên vào hệ thống của trung tâm.\nĐối chiếu dữ liệu với phiếu điểm gốc.',
 'Có máy tính cá nhân, sử dụng thành thạo Excel.\nCẩn thận, nộp đúng hạn.',
 'Làm việc từ xa, giờ linh hoạt.\nThù lao tính theo giờ.', 3),
('anhduong.demo@example.com', 'Gia sư Tiếng Anh lớp 5',
 'Kèm Tiếng Anh cho học sinh lớp 5 tại nhà.\nDạy theo giáo trình của trung tâm.',
 'Sinh viên ngành Ngôn ngữ Anh hoặc có IELTS từ 6.0.\nCó kinh nghiệm dạy kèm là lợi thế.',
 'Thù lao tính theo buổi.\nĐược cung cấp giáo trình và đề kiểm tra.', 1),
('anhduong.demo@example.com', 'Trợ lý giáo vụ trung tâm',
 'Xếp lịch học, liên hệ phụ huynh.\nChuẩn bị tài liệu cho giáo viên trước mỗi lớp.',
 'Tốt nghiệp hoặc sinh viên năm cuối.\nGiao tiếp tốt, dùng được Word, Excel.',
 'Lương tháng, có thể làm ngay sau khi tốt nghiệp.\nNghỉ phép 12 ngày/năm.', 1),
('anhduong.demo@example.com', 'Trợ giảng lớp Tin học cơ bản',
 'Hỗ trợ giáo viên hướng dẫn học viên thực hành Word, Excel.\nGiải đáp thắc mắc của học viên trong giờ thực hành.',
 'Sử dụng thành thạo tin học văn phòng.\nCó chứng chỉ MOS là lợi thế.',
 'Thù lao tính theo buổi.\nĐược cấp giấy xác nhận thực tập.', 2),
('anhduong.demo@example.com', 'Gia sư Toán lớp 6 buổi chiều',
 'Kèm Toán tại nhà học sinh, mỗi buổi 2 giờ.\nGiao và chữa bài tập về nhà.',
 'Nắm chắc kiến thức Toán THCS.\nRảnh buổi chiều các ngày trong tuần.',
 'Thù lao tính theo buổi.\nTrung tâm hỗ trợ tài liệu.', 1),
('anhduong.demo@example.com', 'Trợ giảng IELTS buổi tối',
 'Chấm bài viết, luyện nói cùng học viên nhóm nhỏ.\nTổng hợp lỗi thường gặp cho giáo viên.',
 'IELTS 6.5 trở lên, kỹ năng Writing từ 6.0.\nRảnh buổi tối.',
 'Thù lao tính theo buổi.\nĐược học miễn phí lớp luyện đề IELTS.', 2),
('anhduong.demo@example.com', 'Gia sư Tiếng Anh giao tiếp online',
 'Dạy 1 kèm 1 qua Google Meet.\nDạy theo giáo trình do trung tâm cung cấp.',
 'Giao tiếp tiếng Anh tốt.\nCó máy tính, tai nghe và mạng ổn định.',
 'Làm việc từ xa.\nThù lao tính theo buổi.', 3),
('anhduong.demo@example.com', 'Giáo viên tiếng Anh thiếu nhi',
 'Dạy các lớp tiếng Anh thiếu nhi buổi chiều và tối.\nSoạn giáo án và đánh giá học viên cuối khóa.',
 'Tốt nghiệp Ngôn ngữ Anh hoặc Sư phạm Anh.\nCó chứng chỉ TESOL là lợi thế.',
 'Lương tháng, có lộ trình đào tạo giáo viên.\nĐóng bảo hiểm đầy đủ.', 2),
-- Công ty Sự kiện Sao Việt
('saoviet.demo@example.com', 'Hỗ trợ sự kiện cuối tuần',
 'Đón khách, hướng dẫn khu vực.\nHỗ trợ hậu cần tại sự kiện.',
 'Làm được thứ Bảy, Chủ nhật.\nNgoại hình gọn gàng, giao tiếp tốt.',
 'Có đồng phục và suất ăn.\nThù lao tính theo giờ.', 5),
('saoviet.demo@example.com', 'Phát tờ rơi khai trương cửa hàng',
 'Phát tờ rơi tại khu vực trung tâm thương mại.\nGiới thiệu chương trình khuyến mãi cho khách.',
 'Năng động, không ngại giao tiếp với người lạ.\nĐi làm đúng giờ.',
 'Thù lao tính theo giờ.\nCó áo đồng phục chương trình.', 6),
('saoviet.demo@example.com', 'Cộng tác viên chụp ảnh sự kiện',
 'Chụp ảnh hoạt động tại sự kiện buổi tối.\nChọn lọc và gửi ảnh trong 2 ngày.',
 'Tự chuẩn bị máy ảnh.\nGửi kèm link ảnh đã chụp khi ứng tuyển.',
 'Thù lao tính theo buổi.\nĐược ghi tên tác giả trên fanpage công ty.', 2),
('saoviet.demo@example.com', 'Nhân viên điều phối sự kiện',
 'Lên kế hoạch hậu cần cho sự kiện.\nLiên hệ nhà cung cấp và theo dõi tiến độ.',
 'Tốt nghiệp ngành Quản trị sự kiện, Marketing hoặc liên quan.\nChịu được áp lực, đi công tác được.',
 'Lương tháng và thưởng theo dự án.\nĐóng bảo hiểm theo quy định.', 1),
('saoviet.demo@example.com', 'Trực quầy thông tin trung tâm thương mại',
 'Hướng dẫn khách tham quan.\nPhát phiếu khảo sát và quà tặng tại quầy.',
 'Giao tiếp lịch sự, đứng được cả ca.\nBiết tiếng Anh cơ bản là lợi thế.',
 'Thù lao tính theo giờ.\nCó đồng phục.', 2),
('saoviet.demo@example.com', 'Hướng dẫn viên tham quan cuối tuần',
 'Dẫn đoàn khách tham quan phố cổ.\nGiới thiệu lịch sử, văn hóa địa phương.',
 'Sinh viên ngành Du lịch hoặc Lịch sử.\nGiao tiếp tiếng Anh tốt.',
 'Thù lao tính theo buổi.\nĐược hưởng tiền tip của khách.', 2),
('saoviet.demo@example.com', 'Livestream bán hàng buổi tối',
 'Giới thiệu sản phẩm trong phiên livestream 3 giờ.\nTrả lời bình luận của khách theo kịch bản có sẵn.',
 'Tự tin trước ống kính, nói rõ ràng.\nRảnh buổi tối.',
 'Thù lao tính theo buổi.\nThưởng theo doanh số phiên live.', 2),
('saoviet.demo@example.com', 'Chụp ảnh tiệc cưới cuối tuần',
 'Chụp ảnh phóng sự tiệc cưới.\nGiao ảnh đã chọn lọc trong 3 ngày.',
 'Có máy ảnh riêng.\nCó portfolio ảnh cưới hoặc sự kiện.',
 'Thù lao tính theo buổi.\nHỗ trợ chi phí đi lại.', 2),
('saoviet.demo@example.com', 'Khảo sát khách hàng tại điểm bán',
 'Phỏng vấn nhanh khách mua hàng theo bảng hỏi có sẵn.\nNhập kết quả khảo sát vào điện thoại.',
 'Có điện thoại thông minh.\nGiao tiếp tự nhiên, kiên nhẫn.',
 'Thù lao tính theo buổi.\nĐược tập huấn trước khi đi khảo sát.', 4),
('saoviet.demo@example.com', 'Chuyên viên tổ chức sự kiện',
 'Lên kế hoạch và điều phối sự kiện cho khách hàng doanh nghiệp.\nLàm việc với nhà cung cấp âm thanh, ánh sáng, địa điểm.',
 'Tốt nghiệp ngành Quản trị sự kiện, Marketing hoặc liên quan.\nCó kinh nghiệm tổ chức sự kiện là lợi thế.',
 'Lương tháng và thưởng theo dự án.\nĐóng bảo hiểm đầy đủ.', 1),
-- Công ty TNHH Phần mềm Lam Sơn
('lamson.demo@example.com', 'Nhân viên chăm sóc khách hàng',
 'Tiếp nhận cuộc gọi và email của khách hàng.\nGhi nhận yêu cầu vào hệ thống và chuyển bộ phận kỹ thuật.',
 'Giọng nói rõ ràng, giao tiếp tốt.\nSử dụng máy tính thành thạo.',
 'Được đào tạo 2 tuần.\nLương tháng 13, đóng bảo hiểm đầy đủ.', 2),
('lamson.demo@example.com', 'Thực tập sinh lập trình web',
 'Tham gia dự án React và Spring Boot cùng nhóm phát triển.\nViết và sửa giao diện theo thiết kế, viết test cơ bản.',
 'Sinh viên năm cuối ngành Công nghệ thông tin.\nBiết JavaScript, Java và Git.',
 'Phụ cấp thực tập theo tháng.\nĐược kèm cặp bởi lập trình viên chính, có cơ hội nhận chính thức.', 2),
('lamson.demo@example.com', 'Nhân viên nhập liệu toàn thời gian',
 'Nhập và đối chiếu dữ liệu đơn hàng trên Excel và phần mềm nội bộ.\nBáo cáo sai lệch cho trưởng nhóm.',
 'Cẩn thận, đánh máy nhanh.\nThành thạo Excel.',
 'Lương tháng.\nĐóng bảo hiểm theo quy định.', 2),
('lamson.demo@example.com', 'Trợ lý chăm sóc fanpage',
 'Trả lời tin nhắn, đăng bài theo lịch.\nTổng hợp phản hồi khách hàng hằng tuần.',
 'Viết tiếng Việt chuẩn chính tả.\nBiết dùng Canva là lợi thế.',
 'Làm việc từ xa.\nThù lao tính theo giờ.', 1),
('lamson.demo@example.com', 'Kiểm thử phần mềm bán thời gian',
 'Chạy kịch bản kiểm thử thủ công trên web và điện thoại.\nGhi lỗi vào hệ thống quản lý lỗi.',
 'Sinh viên ngành CNTT hoặc Hệ thống thông tin.\nCẩn thận, mô tả lỗi rõ ràng.',
 'Thù lao tính theo giờ.\nĐược hướng dẫn quy trình kiểm thử thực tế.', 2),
('lamson.demo@example.com', 'Cộng tác viên dịch tài liệu tiếng Anh',
 'Dịch hướng dẫn sử dụng phần mềm từ tiếng Anh sang tiếng Việt.\nRà soát thuật ngữ theo bảng từ vựng của công ty.',
 'Đọc hiểu tiếng Anh chuyên ngành tốt.\nNộp bài đúng hạn.',
 'Làm việc từ xa, giờ linh hoạt.\nThù lao tính theo giờ.', 2),
-- Nhà sách Gió Mới
('gioimoi.demo@example.com', 'Giao báo và tạp chí buổi sáng',
 'Nhận báo tại nhà sách.\nGiao cho khách đặt dài hạn trong khu vực.',
 'Có xe máy.\nDậy sớm, đi làm đúng giờ.',
 'Thù lao tính theo giờ.\nHỗ trợ tiền xăng.', 2),
('gioimoi.demo@example.com', 'Nhân viên kho sách ca sáng',
 'Nhập sách mới, dán tem giá.\nSắp xếp kệ theo danh mục.',
 'Chịu khó, cẩn thận.\nBê được thùng sách nhẹ.',
 'Thù lao tính theo giờ.\nGiảm giá 20% khi mua sách tại nhà sách.', 2),
('gioimoi.demo@example.com', 'Thu ngân nhà sách ca sáng',
 'Tính tiền, đóng gói sách cho khách.\nTư vấn chương trình khuyến mãi.',
 'Cẩn thận, trung thực.\nThân thiện với khách.',
 'Thù lao tính theo giờ.\nGiảm giá 20% khi mua sách tại nhà sách.', 1),
('gioimoi.demo@example.com', 'Tư vấn bán sách thiếu nhi',
 'Giới thiệu sách theo độ tuổi.\nHướng dẫn phụ huynh chọn sách và sắp xếp góc thiếu nhi.',
 'Yêu thích sách thiếu nhi.\nKiên nhẫn với trẻ em và phụ huynh.',
 'Thù lao tính theo giờ.\nGiảm giá 20% khi mua sách tại nhà sách.', 2),
('gioimoi.demo@example.com', 'Nhân viên bán hàng nhà sách ca tối',
 'Tư vấn sách, văn phòng phẩm.\nHỗ trợ thu ngân khi đông khách.',
 'Rảnh ca tối, ít nhất 4 buổi/tuần.\nGiao tiếp tốt.',
 'Thù lao tính theo giờ.\nGiảm giá 20% khi mua sách tại nhà sách.', 2),
('gioimoi.demo@example.com', 'Viết bài giới thiệu sách',
 'Viết bài review sách mới cho website và fanpage.\nKhoảng 3 bài mỗi tuần.',
 'Viết tiếng Việt tốt, chuẩn chính tả.\nGửi kèm 1 bài viết mẫu khi ứng tuyển.',
 'Làm việc từ xa.\nĐược nhận sách mới miễn phí để review.', 2),
('gioimoi.demo@example.com', 'Nhân viên kinh doanh nhà sách',
 'Tìm khách hàng là trường học, doanh nghiệp đặt sách số lượng lớn.\nChăm sóc khách hàng cũ và lập báo giá.',
 'Tốt nghiệp khối ngành Kinh tế hoặc liên quan.\nCó xe máy, giao tiếp tốt.',
 'Lương tháng và thưởng doanh số.\nĐóng bảo hiểm đầy đủ.', 2),
-- Khách sạn Biển Ngọc
('bienngoc.demo@example.com', 'Phụ bếp ca sáng sớm',
 'Sơ chế rau củ.\nChuẩn bị buffet sáng cho khách lưu trú.',
 'Đi làm từ sáng sớm.\nCó giấy khám sức khỏe.',
 'Thù lao tính theo giờ.\nĐược ăn sáng tại khách sạn.', 2),
('bienngoc.demo@example.com', 'Lễ tân khách sạn ca sáng',
 'Đón khách, làm thủ tục nhận và trả phòng.\nTrả lời điện thoại, hỗ trợ đặt tour.',
 'Ưu tiên biết tiếng Anh.\nNgoại hình gọn gàng.',
 'Thù lao tính theo giờ.\nCó đồng phục và suất ăn ca.', 1),
('bienngoc.demo@example.com', 'Phục vụ nhà hàng hải sản ca tối',
 'Đón khách, ghi món.\nPhục vụ bàn và dọn bàn.',
 'Rảnh ca tối.\nNhanh nhẹn, chịu được áp lực đông khách.',
 'Thù lao tính theo giờ.\nCó tiền tip chia đều cuối tuần.', 4),
('bienngoc.demo@example.com', 'Phục vụ quầy bar ca khuya',
 'Pha chế đồ uống không cồn.\nPhục vụ khách tại quầy bar tầng thượng.',
 'Đủ 18 tuổi, làm được ca khuya.\nBiết tiếng Anh giao tiếp.',
 'Thù lao tính theo giờ.\nHỗ trợ xe đưa về sau ca khuya.', 1),
('bienngoc.demo@example.com', 'Nhân viên lễ tân khách sạn',
 'Làm việc theo ca 8 tiếng, xoay ca sáng và chiều.\nĐón khách, làm thủ tục nhận và trả phòng.',
 'Tốt nghiệp ngành Du lịch, Khách sạn hoặc liên quan.\nGiao tiếp tiếng Anh tốt.',
 'Lương tháng, có bảo hiểm.\nPhụ cấp ăn ca.', 2);

UPDATE job_posts j
JOIN users u ON u.id = j.employer_id
JOIN tmp_job_text t ON t.email = u.email AND t.title = j.title
SET j.description  = t.description,
    j.requirements = t.requirements,
    j.benefits     = t.benefits,
    j.vacancies    = t.vacancies
WHERE j.requirements IS NULL;

DROP TEMPORARY TABLE IF EXISTS tmp_job_text;

-- ---------------------------------------------------------------------
-- 3. Tin tự đăng có sẵn đề mục "Yêu cầu:" và "Quyền lợi:" trong mô tả
--    (ví dụ "Trợ lý Makeup Cô Dâu"): tách nguyên văn ra 3 cột.
-- ---------------------------------------------------------------------
UPDATE job_posts j
SET j.requirements = TRIM(BOTH '\n' FROM TRIM(SUBSTRING(j.description,
                       LOCATE('Yêu cầu:', j.description) + CHAR_LENGTH('Yêu cầu:'),
                       LOCATE('Quyền lợi:', j.description) - LOCATE('Yêu cầu:', j.description) - CHAR_LENGTH('Yêu cầu:')))),
    j.benefits     = TRIM(BOTH '\n' FROM TRIM(SUBSTRING(j.description,
                       LOCATE('Quyền lợi:', j.description) + CHAR_LENGTH('Quyền lợi:')))),
    j.description  = TRIM(BOTH '\n' FROM TRIM(REPLACE(SUBSTRING(j.description, 1, LOCATE('Yêu cầu:', j.description) - 1),
                       'Mô tả công việc:', '')))
WHERE j.requirements IS NULL
  AND LOCATE('Yêu cầu:', j.description) > 0
  AND LOCATE('Quyền lợi:', j.description) > LOCATE('Yêu cầu:', j.description);

-- ---------------------------------------------------------------------
-- 4. Hạn nộp cho tin cũ: ngày đăng + 30 ngày
-- ---------------------------------------------------------------------
UPDATE job_posts
SET application_deadline = DATE_ADD(DATE(created_at), INTERVAL 30 DAY)
WHERE application_deadline IS NULL;

-- ---------------------------------------------------------------------
-- 5. Địa chỉ: quận cũ → phường mới (sắp xếp đơn vị hành chính 2025)
--    Chỉ đổi phần đầu "Quận ..., " – phần tỉnh, thành phố giữ nguyên.
-- ---------------------------------------------------------------------
UPDATE job_posts SET location = CONCAT('Phường Sài Gòn',    SUBSTRING(location, CHAR_LENGTH('Quận 1') + 1))         WHERE location LIKE 'Quận 1,%';
UPDATE job_posts SET location = CONCAT('Phường Xuân Hòa',   SUBSTRING(location, CHAR_LENGTH('Quận 3') + 1))         WHERE location LIKE 'Quận 3,%';
UPDATE job_posts SET location = CONCAT('Phường Tân Mỹ',     SUBSTRING(location, CHAR_LENGTH('Quận 7') + 1))         WHERE location LIKE 'Quận 7,%';
UPDATE job_posts SET location = CONCAT('Phường Bình Thạnh', SUBSTRING(location, CHAR_LENGTH('Quận Bình Thạnh') + 1)) WHERE location LIKE 'Quận Bình Thạnh,%';
UPDATE job_posts SET location = CONCAT('Phường Gò Vấp',     SUBSTRING(location, CHAR_LENGTH('Quận Gò Vấp') + 1))     WHERE location LIKE 'Quận Gò Vấp,%';
UPDATE job_posts SET location = CONCAT('Phường Cầu Giấy',   SUBSTRING(location, CHAR_LENGTH('Quận Cầu Giấy') + 1))   WHERE location LIKE 'Quận Cầu Giấy,%';
UPDATE job_posts SET location = CONCAT('Phường Đống Đa',    SUBSTRING(location, CHAR_LENGTH('Quận Đống Đa') + 1))    WHERE location LIKE 'Quận Đống Đa,%';
UPDATE job_posts SET location = CONCAT('Phường Hai Bà Trưng', SUBSTRING(location, CHAR_LENGTH('Quận Hai Bà Trưng') + 1)) WHERE location LIKE 'Quận Hai Bà Trưng,%';
-- Viết tắt "P." → "Phường" (ví dụ "160/63 Phan Huy Ích, P.An Hội Tây, ...")
UPDATE job_posts SET location = REPLACE(location, ', P.An Hội Tây,', ', Phường An Hội Tây,') WHERE location LIKE '%, P.An Hội Tây,%';

SET SQL_SAFE_UPDATES = @old_safe_updates;

-- ---------------------------------------------------------------------
-- Kiểm tra sau khi chạy
-- ---------------------------------------------------------------------
SELECT COUNT(*) AS tong_tin,
       SUM(requirements IS NULL) AS chua_co_yeu_cau,
       SUM(application_deadline IS NULL) AS chua_co_han_nop,
       SUM(location LIKE 'Quận %' OR location LIKE '%, Quận %') AS con_dia_chi_quan
FROM job_posts;
