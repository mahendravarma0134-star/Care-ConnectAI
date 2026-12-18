-- Idempotent sample doctor directory records to seed your Supabase `doctors` table.
insert into public.doctors (full_name, specialty, qualification, hospital_name, city, languages, consultation_fee_inr)
select v.full_name, v.specialty, v.qualification, v.hospital_name, v.city, v.languages, v.consultation_fee_inr
from (
  values
    ('Dr. Ananya Rao', 'General Medicine', 'MBBS, MD (Internal Medicine)', 'Care Connect Outpatient Clinic', 'Hyderabad', array['English','Telugu','Hindi'], 500),
    ('Dr. Karthikeya Sharma', 'Cardiology', 'MBBS, DM (Cardiology)', 'Heart & Vascular Institute', 'Hyderabad', array['English','Telugu'], 900),
    ('Dr. Meera Nair', 'Pediatrics', 'MBBS, MD (Pediatrics)', 'Sunrise Child Care', 'Bengaluru', array['English','Malayalam','Hindi'], 600),
    ('Dr. Vikram Deshmukh', 'Neurology', 'MBBS, DM (Neurology)', 'Metro Neuro Centre', 'Pune', array['English','Marathi','Hindi'], 850)
) as v(full_name, specialty, qualification, hospital_name, city, languages, consultation_fee_inr)
where not exists (
  select 1 from public.doctors d where d.full_name = v.full_name
);
