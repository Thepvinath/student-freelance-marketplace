package com.studentfreelance.backend.service;

import com.studentfreelance.backend.dto.*;
import com.studentfreelance.backend.entity.*;
import com.studentfreelance.backend.repository.*;
import jakarta.persistence.EntityManager;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import java.util.List;

@Service
public class ApplicationService {

    private final ApplicationRepository applications;
    private final JobPostRepository jobs;
    private final UserRepository users;
    private final EntityManager entityManager;
    private final NotificationService notifications;
    private final ReviewService reviews;
    private final StudentProfileRepository studentProfiles;
    private final EmployerProfileRepository employerProfiles;
    private final CvFileService cvFiles;

    public ApplicationService(ApplicationRepository applications,
                              JobPostRepository jobs,
                              UserRepository users,
                              EntityManager entityManager,
                              NotificationService notifications,
                              ReviewService reviews,
                              StudentProfileRepository studentProfiles,
                              EmployerProfileRepository employerProfiles,
                              CvFileService cvFiles) {
        this.applications = applications;
        this.jobs = jobs;
        this.users = users;
        this.entityManager = entityManager;
        this.notifications = notifications;
        this.reviews = reviews;
        this.studentProfiles = studentProfiles;
        this.employerProfiles = employerProfiles;
        this.cvFiles = cvFiles;
    }

    @Transactional
    public ApplicationResponse apply(Long jobId, Long studentId, ApplyJobRequest request) {
        var student = users.findById(studentId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.UNAUTHORIZED));
        if (student.getRole() != Role.STUDENT) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Only students can apply");
        }

        JobPost job = jobs.findById(jobId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        // FR-12: tin chưa được ADMIN duyệt thì coi như không tồn tại với sinh viên
        if (job.getModerationStatus() != ModerationStatus.APPROVED) {
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found");
        }
        if (job.getJobStatus() != JobStatus.OPEN) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Job is no longer open");
        }
        // Sprint 6: quá hạn nộp hồ sơ thì không nhận đơn
        if (!job.isAcceptingApplications(java.time.LocalDate.now())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Application deadline has passed");
        }
        if (applications.existsByJobIdAndStudentId(jobId, studentId)) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "You already applied for this job");
        }

        JobApplication application = new JobApplication();
        application.setJobId(jobId);
        application.setStudentId(studentId);
        application.setIntroduction(clean(request.introduction()));
        application.setCvUrl(cvFiles.checkCvUrl(request.cvUrl(), studentId)); // Sprint 5: liên kết hoặc file CV đã tải lên
        application.setStatus(ApplicationStatus.PENDING);

        try {
            JobApplication saved = applications.saveAndFlush(application);
            entityManager.refresh(saved); // get MySQL DEFAULT applied_at
            // FR-11: báo cho nhà tuyển dụng có đơn mới
            notifications.notify(job.getEmployerId(), saved.getId(),
                student.getFullName() + " đã ứng tuyển \u201C" + job.getTitle() + "\u201D.");
            return toResponse(saved, false);
        } catch (DataIntegrityViolationException exception) {
            // Also enforce one application per student per job in MySQL.
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Application already exists or violates a database constraint", exception);
        }
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> myApplications(Long studentId) {
        return withReviewFlags(applications.findByStudentIdOrderByAppliedAtDesc(studentId), studentId);
    }

    @Transactional(readOnly = true)
    public List<ApplicationResponse> jobApplications(Long jobId, Long employerId) {
        requireOwnedJob(jobId, employerId);
        return withReviewFlags(applications.findByJobIdOrderByAppliedAtDesc(jobId), employerId);
    }

    // FR-10: đánh dấu đơn nào người xem đã đánh giá
    private List<ApplicationResponse> withReviewFlags(List<JobApplication> list, Long viewerId) {
        var reviewed = reviews.reviewedApplicationIds(viewerId,
            list.stream().map(JobApplication::getId).toList());
        return list.stream().map(app -> toResponse(app, reviewed.contains(app.getId()))).toList();
    }

    @Transactional
    public ApplicationResponse updateStatus(Long applicationId,
                                            Long employerId,
                                            UpdateApplicationStatusRequest request) {
        JobApplication application = applications.findById(applicationId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Application not found"));
        JobPost job = requireOwnedJob(application.getJobId(), employerId);

        if (request.status() == ApplicationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST,
                "Employer can only APPROVE or REJECT");
        }
        if (application.getStatus() != ApplicationStatus.PENDING) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                "Application was already reviewed");
        }
        application.setStatus(request.status());
        JobApplication saved = applications.saveAndFlush(application);
        // FR-11: báo kết quả cho sinh viên
        notifications.notify(saved.getStudentId(), saved.getId(),
            request.status() == ApplicationStatus.APPROVED
                ? "Đơn ứng tuyển \u201C" + job.getTitle() + "\u201D đã được chấp nhận. Xem thông tin liên hệ nhà tuyển dụng trong mục Đơn đã ứng tuyển."
                : "Đơn ứng tuyển \u201C" + job.getTitle() + "\u201D chưa được chấp nhận.");
        return toResponse(saved, false);
    }

    private JobPost requireOwnedJob(Long jobId, Long employerId) {
        return jobs.findByIdAndEmployerId(jobId, employerId)
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
    }

    private ApplicationResponse toResponse(JobApplication application, boolean reviewedByMe) {
        JobPost job = jobs.findById(application.getJobId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Job not found"));
        User student = users.findById(application.getStudentId())
            .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Student not found"));

        // Sprint 5: hai bên chỉ thấy số điện thoại / email của nhau sau khi đơn được chấp nhận.
        String studentPhone = null;
        String employerName = null;
        String employerEmail = null;
        String employerPhone = null;
        if (application.getStatus() == ApplicationStatus.APPROVED) {
            studentPhone = studentProfiles.findById(student.getId())
                .map(StudentProfile::getPhone).orElse(null);
            User employer = users.findById(job.getEmployerId()).orElse(null);
            EmployerProfile profile = employerProfiles.findById(job.getEmployerId()).orElse(null);
            employerEmail = employer == null ? null : employer.getEmail();
            employerPhone = profile == null ? null : profile.getContactPhone();
            employerName = profile != null && profile.getOrganizationName() != null
                    && !profile.getOrganizationName().isBlank()
                ? profile.getOrganizationName()
                : employer == null ? null : employer.getFullName();
        }

        return new ApplicationResponse(
            application.getId(), job.getId(), job.getTitle(),
            student.getId(), student.getFullName(), student.getEmail(),
            application.getIntroduction(), application.getCvUrl(),
            application.getStatus(), application.getAppliedAt(),
            job.getEmployerId(), job.getJobStatus(), reviewedByMe,
            studentPhone, employerName, employerEmail, employerPhone
        );
    }


    private static String clean(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }
}
