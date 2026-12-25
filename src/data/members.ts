export type PublicMember = {
  id: string
  name: string
  designation: string
  department?: string
  photo: string
  tagline: string
  bio: string
  interests: string[]
  vision: string
  institution?: string
  year?: string
  philosophy?: string
}

export const foundingMembers: PublicMember[] = [
  {
    id: 'SLC-F001', name: 'Uttakaladeba Garnaik', designation: 'Founder & Team Leader',
    photo: '/assets/members/uttakaladeba-garnaik.png',
    tagline: 'Building Ideas. Creating Technology. All Rounder. Connecting Minds.',
    bio: 'Uttakaladeba Garnaik is the Founder and Team Leader of SALTICOR — THE CYBER SPIDER, a student-led technology organization built around innovation, collaboration, technical learning and real-world problem-solving. As a Computer Science and Engineering student, he is passionate about software development, cybersecurity, artificial intelligence, web technologies and emerging innovations. Through SALTICOR, he aims to bring ambitious minds together, encourage practical learning and turn ideas into real solutions.',
    interests: ['Software Engineering', 'Cybersecurity & Ethical Hacking', 'AI & Machine Learning', 'Full-Stack Web Development', 'Technology Entrepreneurship', 'Research & Innovation', 'Digital Products'],
    vision: 'Grow SALTICOR from a college-level team into a recognized university, national and eventually international technology organization.',
    philosophy: 'Don’t just learn technology. Build with it. Don’t just follow innovation. Create it.',
  },
  {
    id: 'SLC-F002', name: 'Tejasmita Das', designation: 'Cybersecurity Associate', photo: '/assets/members/tejasmita.jpg',
    tagline: 'Think Secure. Communicate Strong. Innovate Fearlessly.',
    bio: 'Tejasmita Das is a technology enthusiast interested in cybersecurity, digital safety and emerging technologies. She values communication, teamwork and collaboration, and is learning how responsible technology can help create a safer digital future.',
    interests: ['Cybersecurity & Information Security', 'Ethical Hacking & Digital Safety', 'Network Security Fundamentals', 'Emerging Technologies', 'Communication & Collaboration', 'Problem-Solving'],
    vision: 'Develop strong cybersecurity knowledge and contribute to a safer, more secure digital environment.',
  },
  {
    id: 'SLC-F003', name: 'Ashirbada Barik', designation: 'AI & Innovation Associate', photo: '/assets/members/ashirbada-barik.jpeg',
    tagline: 'Engineering Ideas. Exploring Intelligence. Building Tomorrow.',
    bio: 'Ashirbada Barik is a first-year B.Tech student pursuing Electrical Engineering at Nalanda Institute of Technology. He is interested in how AI can work alongside electrical engineering to address real-world challenges, and is strengthening his technical foundation through continuous learning and practical exploration.',
    interests: ['Electrical Engineering & Systems', 'AI & Machine Learning', 'Emerging Technologies', 'Data Handling & Productivity Tools', 'Technical Learning'],
    vision: 'Become a skilled Electrical Engineer with a strong understanding of AI-driven technologies and their applications.',
    institution: 'Nalanda Institute of Technology', year: 'First-year B.Tech · Electrical Engineering',
  },
  {
    id: 'SLC-F004', name: 'Pratyush Swain', designation: 'Software Development Associate', photo: '/assets/members/pratyush-swain.jpeg',
    tagline: 'Code. Create. Innovate. Repeat.',
    bio: 'Pratyush Swain is a B.Tech student and aspiring Software Developer who enjoys exploring programming languages, learning how technology works and building problem-solving skills through practice. He is currently learning C, Python and Web Development.',
    interests: ['Software Development', 'C & Python Programming', 'Web Development', 'Coding & Problem-Solving', 'Emerging Technologies'],
    vision: 'Become a skilled Software Developer, build practical projects and keep growing with technology.',
    institution: 'Nalanda Institute of Technology, Bhubaneswar',
  },
]
