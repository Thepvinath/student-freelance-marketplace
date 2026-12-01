package com.studentfreelance.backend.dto;

import com.studentfreelance.backend.entity.JobPost;
import com.studentfreelance.backend.entity.EmploymentType;
import com.studentfreelance.backend.entity.JobStatus;
import com.studentfreelance.backend.entity.ModerationStatus;
import com.studentfreelance.backend.entity.SalaryUnit;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;

public record JobPostResponse(
    Long id,
    Long employerId,
    // Sprint 6: tên công ty (organization_name), nếu trống thì họ tên nhà tuyển dụng
    String employerName,
    String title,
    String description,
    String requirements,
    String benefits,
    Integer vacancies,
    LocalDate applicationDeadline,
    String industry,
    String location,
    BigDecimal salaryMin,
    BigDecimal salaryMax,
    SalaryUnit salaryUnit,
    String workSchedule,
    LocalTime startTime,
    LocalTime endTime,
    EmploymentType employmentType,
    JobStatus jobStatus,
    // FR-12: nhà tuyển dụng thấy tin đang chờ duyệt / bị từ chối và lý do
    ModerationStatus moderationStatus,
    String moderationNote,
    LocalDateTime reviewedAt,
    LocalDateTime createdAt
) {
    public static JobPostResponse from(JobPost job) {
        return from(job, null);
    }

    public static JobPostResponse from(JobPost job, String employerName) {
        return new JobPostResponse(
            job.getId(),
            job.getEmployerId(),
            employerName,
            job.getTitle(),
            job.getDescription(),
            job.getRequirements(),
            job.getBenefits(),
            job.getVacancies(),
            job.getApplicationDeadline(),
            job.getIndustry(),
            job.getLocation(),
            job.getSalaryMin(),
            job.getSalaryMax(),
            job.getSalaryUnit(),
            job.getWorkSchedule(),
            job.getStartTime(),
            job.getEndTime(),
            job.getEmploymentType(),
            job.getJobStatus(),
            job.getModerationStatus(),
            job.getModerationNote(),
            job.getReviewedAt(),
            job.getCreatedAt()
        );
    }
}
