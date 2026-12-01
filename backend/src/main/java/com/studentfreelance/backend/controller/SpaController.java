package com.studentfreelance.backend.controller;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

// Sprint 6: mở trực tiếp đường dẫn /viec-lam/123 (ví dụ từ link được chia sẻ)
// thì trả về giao diện React; React đọc id trên URL rồi tải tin từ /api/jobs/123.
@Controller
public class SpaController {

    @GetMapping("/viec-lam/{id:\\d+}")
    public String jobDetail() {
        return "forward:/index.html";
    }
}
