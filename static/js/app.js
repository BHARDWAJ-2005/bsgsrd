// BSG Sangareddy Interactive Client Script

document.addEventListener('DOMContentLoaded', function () {
    // 1. Cascading Mandal -> School Dropdown
    const mandalSelect = document.getElementById('mandal-select');
    const schoolSelect = document.getElementById('school-select');
    const schoolInfoBadge = document.getElementById('school-info-badge');

    if (mandalSelect && schoolSelect) {
        mandalSelect.addEventListener('change', function () {
            const mandalId = this.value;
            schoolSelect.innerHTML = '<option value="">Loading recognized schools...</option>';
            schoolSelect.disabled = true;
            if (schoolInfoBadge) schoolInfoBadge.classList.add('hidden');

            if (!mandalId) {
                schoolSelect.innerHTML = '<option value="">-- First Select a Mandal --</option>';
                schoolSelect.disabled = true;
                return;
            }

            fetch(`/api/schools-by-mandal/?mandal_id=${mandalId}`)
                .then(res => res.json())
                .then(data => {
                    schoolSelect.innerHTML = '<option value="">-- Select Your School --</option>';
                    if (data.schools && data.schools.length > 0) {
                        data.schools.forEach(sch => {
                            const opt = document.createElement('option');
                            opt.value = sch.udise_code;
                            opt.textContent = `${sch.display_name} (UDISE: ${sch.udise_code}) [${sch.school_type_display.split('(')[0].trim()}]`;
                            opt.dataset.type = sch.school_type_display;
                            opt.dataset.boysQ = sch.boys_quota;
                            opt.dataset.girlsQ = sch.girls_quota;
                            opt.dataset.enrolled = sch.enrolled;
                            schoolSelect.appendChild(opt);
                        });
                        schoolSelect.disabled = false;
                    } else {
                        schoolSelect.innerHTML = '<option value="">No schools found for this mandal</option>';
                    }
                })
                .catch(err => {
                    console.error('Error fetching schools:', err);
                    schoolSelect.innerHTML = '<option value="">Error loading schools</option>';
                });
        });

        schoolSelect.addEventListener('change', function () {
            const selectedOpt = this.options[this.selectedIndex];
            if (schoolInfoBadge && selectedOpt && selectedOpt.value) {
                schoolInfoBadge.classList.remove('hidden');
                document.getElementById('badge-school-type').textContent = selectedOpt.dataset.type || '';
                document.getElementById('badge-school-quota').textContent = `Quota: ${selectedOpt.dataset.boysQ} Boys · ${selectedOpt.dataset.girlsQ} Girls`;
            } else if (schoolInfoBadge) {
                schoolInfoBadge.classList.add('hidden');
            }
        });
    }

    // 2. Mode Toggle (SHORT vs BRIEF) & Remembered Preference
    const modeShortBtn = document.getElementById('mode-short-btn');
    const modeBriefBtn = document.getElementById('mode-brief-btn');
    const modeInput = document.getElementById('detail_level_input');
    const briefFields = document.querySelectorAll('.brief-field-group');

    function setFormMode(mode) {
        if (!modeInput) return;
        modeInput.value = mode;
        localStorage.setItem('bsg_enrollment_mode', mode);

        if (mode === 'BRIEF') {
            if (modeBriefBtn) {
                modeBriefBtn.classList.add('bg-blue-600', 'text-white', 'shadow');
                modeBriefBtn.classList.remove('bg-white', 'text-slate-700');
            }
            if (modeShortBtn) {
                modeShortBtn.classList.remove('bg-blue-600', 'text-white', 'shadow');
                modeShortBtn.classList.add('bg-white', 'text-slate-700');
            }
            briefFields.forEach(el => {
                if (el.id !== 'boys-measurements-container' && el.id !== 'girls-measurements-container') {
                    el.classList.remove('hidden');
                }
            });
        } else {
            if (modeShortBtn) {
                modeShortBtn.classList.add('bg-blue-600', 'text-white', 'shadow');
                modeShortBtn.classList.remove('bg-white', 'text-slate-700');
            }
            if (modeBriefBtn) {
                modeBriefBtn.classList.remove('bg-blue-600', 'text-white', 'shadow');
                modeBriefBtn.classList.add('bg-white', 'text-slate-700');
            }
            briefFields.forEach(el => el.classList.add('hidden'));
        }
        toggleGenderMeasurements();
    }

    // 3. Gender Toggle for Student Form (Boys vs Girls measurements)
    const genderSelect = document.getElementById('student_gender_select');
    const boysMeasContainer = document.getElementById('boys-measurements-container');
    const girlsMeasContainer = document.getElementById('girls-measurements-container');

    function toggleGenderMeasurements() {
        if (!genderSelect) return;
        const isBrief = !modeInput || modeInput.value === 'BRIEF';
        if (!isBrief) {
            if (boysMeasContainer) boysMeasContainer.classList.add('hidden');
            if (girlsMeasContainer) girlsMeasContainer.classList.add('hidden');
            return;
        }
        const gender = genderSelect.value;
        if (gender === 'BOY') {
            if (boysMeasContainer) boysMeasContainer.classList.remove('hidden');
            if (girlsMeasContainer) girlsMeasContainer.classList.add('hidden');
        } else if (gender === 'GIRL') {
            if (girlsMeasContainer) girlsMeasContainer.classList.remove('hidden');
            if (boysMeasContainer) boysMeasContainer.classList.add('hidden');
        } else {
            if (boysMeasContainer) boysMeasContainer.classList.add('hidden');
            if (girlsMeasContainer) girlsMeasContainer.classList.add('hidden');
        }
    }

    if (modeShortBtn && modeBriefBtn) {
        modeShortBtn.addEventListener('click', () => setFormMode('SHORT'));
        modeBriefBtn.addEventListener('click', () => setFormMode('BRIEF'));

        // Load saved mode or default to SHORT
        const savedMode = localStorage.getItem('bsg_enrollment_mode') || 'SHORT';
        setFormMode(savedMode);
    }

    if (genderSelect) {
        genderSelect.addEventListener('change', toggleGenderMeasurements);
        toggleGenderMeasurements();
    }

    // 4. Client-side Fast Table Filter
    const liveSearchInput = document.getElementById('table-live-search');
    if (liveSearchInput) {
        liveSearchInput.addEventListener('input', function () {
            const query = this.value.toLowerCase().trim();
            const rows = document.querySelectorAll('.student-table-row');
            rows.forEach(row => {
                const text = row.textContent.toLowerCase();
                if (text.includes(query)) {
                    row.style.display = '';
                } else {
                    row.style.display = 'none';
                }
            });
        });
    }

    // 5. Real-time Live Stats Poller (pauses when server is down or tab is in background)
    let pollFailures = 0;
    let pollInterval = null;

    function refreshLiveStats() {
        if (pollFailures >= 3) return;
        fetch('/api/live-stats/')
            .then(res => {
                if (!res.ok) throw new Error('Network error');
                return res.json();
            })
            .then(data => {
                pollFailures = 0;
                const liveCountEnrolled = document.getElementById('live-count-enrolled');
                const liveCountSchools = document.getElementById('live-count-schools');
                const liveCountMandals = document.getElementById('live-count-mandals');
                if (liveCountEnrolled) liveCountEnrolled.textContent = data.enrolled_total;
                if (liveCountSchools) liveCountSchools.textContent = data.schools_count;
                if (liveCountMandals) liveCountMandals.textContent = data.mandals_count;
            })
            .catch(() => {
                pollFailures++;
                if (pollFailures >= 3 && pollInterval) {
                    clearInterval(pollInterval);
                }
            });
    }

    // Poll every 45 seconds only when page is visible
    pollInterval = setInterval(() => {
        if (!document.hidden) {
            refreshLiveStats();
        }
    }, 45000);

    // 6. AJAX Submit for Enroll & Edit Student Forms (prevents raw JSON page)
    function attachStudentFormAjax(formId) {
        const form = document.getElementById(formId);
        if (!form) return;

        form.addEventListener('submit', function (e) {
            e.preventDefault();
            const submitBtn = form.querySelector('button[type="submit"]');
            const origText = submitBtn ? submitBtn.innerHTML : '';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.innerHTML = 'Saving...';
            }

            let errBox = form.querySelector('.ajax-form-error');
            if (!errBox) {
                errBox = document.createElement('div');
                errBox.className = 'ajax-form-error hidden p-3 rounded-xl bg-red-50 border border-red-200 text-red-800 text-xs font-semibold';
                form.prepend(errBox);
            }
            errBox.classList.add('hidden');
            errBox.textContent = '';

            fetch(form.action, {
                method: 'POST',
                body: new FormData(form),
                headers: {
                    'X-Requested-With': 'XMLHttpRequest'
                }
            })
                .then(async res => {
                    const data = await res.json().catch(() => null);
                    if (!res.ok || !data || !data.success) {
                        throw new Error((data && data.message) || 'Could not save student. Please check your inputs.');
                    }
                    window.location.reload();
                })
                .catch(err => {
                    errBox.textContent = err.message || 'Network error. Please try again.';
                    errBox.classList.remove('hidden');
                    errBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
                    if (submitBtn) {
                        submitBtn.disabled = false;
                        submitBtn.innerHTML = origText;
                    }
                });
        });
    }

    attachStudentFormAjax('enroll_student_form');
    attachStudentFormAjax('edit_student_form');
});

// Global Modal Handlers
function openModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.remove('hidden');
        document.body.style.overflow = 'hidden';
    }
}

function closeModal(modalId) {
    const modal = document.getElementById(modalId);
    if (modal) {
        modal.classList.add('hidden');
        document.body.style.overflow = '';
    }
}

// Edit Student Modal Loader
function openEditStudentModal(studentId) {
    fetch(`/students/${studentId}/json/`)
        .then(res => res.json())
        .then(data => {
            if (!data.success) {
                alert('Could not load student data.');
                return;
            }
            const s = data.student;
            document.getElementById('edit_student_form').action = `/students/${s.id}/edit/`;
            document.getElementById('edit_student_id').value = s.id;
            document.getElementById('edit_name').value = s.name;
            document.getElementById('edit_father_name').value = s.father_name;
            document.getElementById('edit_class_level').value = s.class_level;
            document.getElementById('edit_height_cm').value = s.height_cm;
            document.getElementById('edit_uniform_size').value = s.uniform_size;
            document.getElementById('edit_shoe_size').value = s.shoe_size;
            document.getElementById('edit_dob').value = s.dob;
            document.getElementById('edit_parent_mobile').value = s.parent_mobile;
            document.getElementById('edit_gender_badge').textContent = s.gender === 'BOY' ? 'Boy (Scout/Cub)' : 'Girl (Guide/Bulbul)';

            const boysBox = document.getElementById('edit_boys_measurements');
            const girlsBox = document.getElementById('edit_girls_measurements');
            if (s.gender === 'BOY') {
                boysBox.classList.remove('hidden');
                girlsBox.classList.add('hidden');
                boysBox.querySelectorAll('input').forEach(el => { el.disabled = false; });
                girlsBox.querySelectorAll('input').forEach(el => { el.disabled = true; });
                document.getElementById('edit_chest').value = s.chest;
                document.getElementById('edit_waist').value = s.waist;
                document.getElementById('edit_neck').value = s.neck;
                document.getElementById('edit_shoulder').value = s.shoulder;
                document.getElementById('edit_sleeve').value = s.sleeve;
                document.getElementById('edit_shirt_length').value = s.shirt_length;
                document.getElementById('edit_pant_length').value = s.pant_length;
            } else {
                boysBox.classList.add('hidden');
                girlsBox.classList.remove('hidden');
                boysBox.querySelectorAll('input').forEach(el => { el.disabled = true; });
                girlsBox.querySelectorAll('input').forEach(el => { el.disabled = false; });
                document.getElementById('edit_bust').value = s.bust;
                document.getElementById('edit_waist_g').value = s.waist;
                document.getElementById('edit_hip').value = s.hip;
                document.getElementById('edit_shoulder_g').value = s.shoulder;
                document.getElementById('edit_sleeve_g').value = s.sleeve;
                document.getElementById('edit_kameez_length').value = s.kameez_length;
                document.getElementById('edit_salwar_length').value = s.salwar_length;
            }

            openModal('editStudentModal');
        })
        .catch(err => {
            console.error('Error fetching student:', err);
            alert('Failed to load student details.');
        });
}

function syncGenderFromRole(role) {
    const genderSelect = document.getElementById('lm_gender');
    if (!genderSelect) return;
    if (role === 'GUIDE_CAPTAIN' || role === 'FLOCK_LEADER') {
        genderSelect.value = 'FEMALE';
        handleGenderSwitch('FEMALE');
    } else if (role === 'SCOUT_MASTER' || role === 'CUB_MASTER') {
        genderSelect.value = 'MALE';
        handleGenderSwitch('MALE');
    }
}

function handleGenderSwitch(gender) {
    const styleBox = document.getElementById('lm_female_style_box');
    const styleSelect = document.getElementById('lm_female_uniform_style');

    if (gender === 'FEMALE') {
        if (styleBox) styleBox.classList.remove('hidden');
        const style = styleSelect ? (styleSelect.value || 'SAREE') : 'SAREE';
        handleFemaleStyleSwitch(style);
    } else {
        if (styleBox) styleBox.classList.add('hidden');
        const maleBox = document.getElementById('lm_male_measurements');
        const femaleBox = document.getElementById('lm_female_measurements');
        const heading = document.getElementById('lm_meas_heading');
        const legacyBox = document.getElementById('lm_legacy_box');
        const chestLbl = document.getElementById('lm_chest_bust_lbl');
        const neckBox = document.getElementById('lm_neck_box');
        const hipBox = document.getElementById('lm_hip_box');

        if (maleBox) maleBox.classList.remove('hidden');
        if (femaleBox) femaleBox.classList.add('hidden');
        if (heading) heading.textContent = 'Tailoring Measurements (Inches)';
        if (legacyBox) legacyBox.classList.add('hidden');
        if (chestLbl) chestLbl.textContent = 'Chest';
        if (neckBox) neckBox.classList.remove('hidden');
        if (hipBox) hipBox.classList.add('hidden');
    }
}

function handleFemaleStyleSwitch(style) {
    const maleBox = document.getElementById('lm_male_measurements');
    const femaleBox = document.getElementById('lm_female_measurements');
    const heading = document.getElementById('lm_meas_heading');
    const legacyBox = document.getElementById('lm_legacy_box');
    const chestLbl = document.getElementById('lm_chest_bust_lbl');
    const neckBox = document.getElementById('lm_neck_box');
    const hipBox = document.getElementById('lm_hip_box');

    if (style === 'SHIRT_PANT') {
        if (maleBox) maleBox.classList.remove('hidden');
        if (femaleBox) femaleBox.classList.add('hidden');
        if (heading) heading.textContent = 'Female Shirt & Pant Measurements (Inches)';
        if (legacyBox) legacyBox.classList.add('hidden');
        if (chestLbl) chestLbl.textContent = 'Bust';
        if (neckBox) neckBox.classList.add('hidden');
        if (hipBox) hipBox.classList.remove('hidden');
    } else {
        if (maleBox) maleBox.classList.add('hidden');
        if (femaleBox) femaleBox.classList.remove('hidden');
        if (heading) heading.textContent = 'Blouse / (UPPER) Measurements (Inches)';
        if (legacyBox && window._currentLeaderHasLegacy) {
            legacyBox.classList.remove('hidden');
        }
    }
}

function formatLegacyLeaderSummary(l) {
    const parts = [];
    const hasVal = (v) => v !== undefined && v !== null && v !== '' && v !== 'None';
    if (hasVal(l.chest_bust)) parts.push(`Chest/Bust: <b>${l.chest_bust}"</b>`);
    if (hasVal(l.waist)) parts.push(`Waist: <b>${l.waist}"</b>`);
    if (hasVal(l.shoulder)) parts.push(`Shoulder: <b>${l.shoulder}"</b>`);
    if (hasVal(l.neck)) parts.push(`Neck: <b>${l.neck}"</b>`);
    if (hasVal(l.sleeve)) parts.push(`Sleeve: <b>${l.sleeve}"</b>`);
    if (hasVal(l.top_length)) parts.push(`Shirt Length: <b>${l.top_length}"</b>`);
    if (hasVal(l.bottom_length)) parts.push(`Pant Length: <b>${l.bottom_length}"</b>`);
    if (hasVal(l.hip)) parts.push(`Hip: <b>${l.hip}"</b>`);
    return parts.join(' · ');
}

function openSchoolLeaderEditById(leaderId) {
    const map = window.UNIT_LEADERS_MAP || {};
    const l = map[leaderId];
    if (!l) {
        alert('Leader details not found. Please reload the page.');
        return;
    }
    openSchoolLeaderEditObject(l);
}

function openSchoolLeaderEditObject(l) {
    const title = document.getElementById('leader_meas_title');
    if (title) title.textContent = `Edit Unit Leader: ${l.name || ''}`;

    const sub = document.getElementById('leader_meas_subtitle');
    if (sub) sub.textContent = l.gender === 'FEMALE'
        ? `Update official details and Saree & Blouse measurements for ${l.name || ''}`
        : `Update official details and tailoring measurements for ${l.name || ''}`;

    const setVal = (elemId, val) => {
        const el = document.getElementById(elemId);
        if (el) el.value = (val !== undefined && val !== null && val !== 'None') ? val : '';
    };

    setVal('lm_leader_id', l.id);
    setVal('lm_name', l.name);
    setVal('lm_role', l.role);
    setVal('lm_gender', l.gender);
    setVal('lm_female_uniform_style', l.female_uniform_style || 'SAREE');
    setVal('lm_designation', l.designation);
    setVal('lm_mobile', l.mobile);
    setVal('lm_email', l.email);
    setVal('lm_uniform_size', l.uniform_size);
    setVal('lm_shoe_size', l.shoe_size);
    setVal('lm_height_cm', l.height_cm);

    // Male fields
    setVal('lm_chest_bust', l.chest_bust);
    setVal('lm_waist', l.waist);
    setVal('lm_neck', l.neck);
    setVal('lm_shoulder', l.shoulder);
    setVal('lm_sleeve', l.sleeve);
    setVal('lm_top_length', l.top_length);
    setVal('lm_bottom_length', l.bottom_length);
    setVal('lm_hip', l.hip);

    // Female Saree & Blouse fields
    setVal('lm_saree_length', l.saree_length);
    setVal('lm_blouse_bust', l.blouse_bust);
    setVal('lm_blouse_waist', l.blouse_waist);
    setVal('lm_blouse_shoulder', l.blouse_shoulder);
    setVal('lm_blouse_length', l.blouse_length);
    setVal('lm_blouse_sleeve_length', l.blouse_sleeve_length);
    setVal('lm_blouse_sleeve_round', l.blouse_sleeve_round);
    setVal('lm_blouse_armhole', l.blouse_armhole);
    setVal('lm_blouse_front_neck', l.blouse_front_neck);
    setVal('lm_blouse_back_neck', l.blouse_back_neck);

    window._currentLeaderHasLegacy = !!(l.gender === 'FEMALE' && l.has_legacy_shirt_pant);
    handleGenderSwitch(l.gender || 'MALE');

    const legacyBox = document.getElementById('lm_legacy_box');
    const legacySummary = document.getElementById('lm_legacy_summary');
    if (legacyBox && legacySummary) {
        if (window._currentLeaderHasLegacy && (l.female_uniform_style || 'SAREE') !== 'SHIRT_PANT') {
            legacySummary.innerHTML = formatLegacyLeaderSummary(l);
            legacyBox.classList.remove('hidden');
        } else {
            legacySummary.innerHTML = '';
            legacyBox.classList.add('hidden');
        }
    }

    openModal('leaderMeasurementModal');
}

function deleteLeaderLegacyFromModal(prefix) {
    const idEl = document.getElementById(`${prefix}_leader_id`);
    const nameEl = document.getElementById(`${prefix}_name`);
    const leaderId = idEl ? idEl.value : '';
    const leaderName = nameEl ? nameEl.value : 'this leader';
    if (!leaderId) return;
    if (!confirm(`Delete previous shirt & pant measurements for ${leaderName}? Any new Saree & Blouse measurements will remain intact.`)) {
        return;
    }
    const form = document.getElementById(`${prefix}_delete_legacy_form`);
    if (form) {
        form.action = `/leaders/${leaderId}/delete-legacy-measurements/`;
        form.submit();
    }
}

function openSchoolLeaderEditModal(id, name, role, gender, designation, mobile, email, uniform_size, shoe_size, height_cm, chest_bust, waist, neck, shoulder, sleeve, top_length, bottom_length, hip) {
    openSchoolLeaderEditObject({
        id, name, role, gender, designation, mobile, email, uniform_size, shoe_size, height_cm,
        chest_bust, waist, neck, shoulder, sleeve, top_length, bottom_length, hip
    });
}

function openAppointLeaderModal() {
    const title = document.getElementById('leader_meas_title');
    if (title) title.textContent = 'Appoint Designated Unit Leader';

    const sub = document.getElementById('leader_meas_subtitle');
    if (sub) sub.textContent = 'Enter new teacher leader details and uniform measurements';

    const clearField = (elemId) => {
        const el = document.getElementById(elemId);
        if (el) el.value = '';
    };

    [
        'lm_leader_id', 'lm_name', 'lm_designation', 'lm_mobile', 'lm_email',
        'lm_uniform_size', 'lm_shoe_size', 'lm_height_cm',
        'lm_chest_bust', 'lm_waist', 'lm_neck', 'lm_shoulder', 'lm_sleeve',
        'lm_top_length', 'lm_bottom_length', 'lm_hip',
        'lm_saree_length',
        'lm_blouse_bust', 'lm_blouse_waist', 'lm_blouse_shoulder', 'lm_blouse_length',
        'lm_blouse_sleeve_length', 'lm_blouse_sleeve_round', 'lm_blouse_armhole',
        'lm_blouse_front_neck', 'lm_blouse_back_neck'
    ].forEach(clearField);

    window._currentLeaderHasLegacy = false;
    const styleEl = document.getElementById('lm_female_uniform_style');
    if (styleEl) styleEl.value = 'SAREE';
    const legacyBox = document.getElementById('lm_legacy_box');
    if (legacyBox) legacyBox.classList.add('hidden');

    const roleSelect = document.getElementById('lm_role');
    if (roleSelect && roleSelect.options.length > 0) {
        roleSelect.selectedIndex = 0;
        syncGenderFromRole(roleSelect.value);
    } else {
        handleGenderSwitch('MALE');
    }

    openModal('leaderMeasurementModal');
}

function openLeaderMeasurementModal(id, name, gender, uniform_size, shoe_size, height_cm, chest_bust, waist, neck, shoulder, sleeve, top_length, bottom_length, hip) {
    openSchoolLeaderEditModal(id, name, '', gender, '', '', '', uniform_size, shoe_size, height_cm, chest_bust, waist, neck, shoulder, sleeve, top_length, bottom_length, hip);
}
