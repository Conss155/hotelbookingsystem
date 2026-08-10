const sql=`DROP DATABASE IF EXISTS hotel_booking_db;
CREATE DATABASE hotel_booking_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE hotel_booking_db;

CREATE TABLE Guest (
 guest_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 first_name VARCHAR(60) NOT NULL,
 last_name VARCHAR(60) NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE,
 phone VARCHAR(30),
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE Room_Type (
 room_type_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 type_name VARCHAR(60) NOT NULL UNIQUE,
 description VARCHAR(255),
 base_price DECIMAL(10,2) NOT NULL,
 max_guests TINYINT UNSIGNED NOT NULL,
 CHECK (base_price >= 0),
 CHECK (max_guests > 0)
) ENGINE=InnoDB;

CREATE TABLE Room (
 room_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 room_type_id INT UNSIGNED NOT NULL,
 room_number VARCHAR(10) NOT NULL UNIQUE,
 floor_number TINYINT UNSIGNED NOT NULL,
 status ENUM('Available','Maintenance','Inactive') NOT NULL DEFAULT 'Available',
 FOREIGN KEY (room_type_id) REFERENCES Room_Type(room_type_id)
   ON UPDATE CASCADE ON DELETE RESTRICT,
 INDEX idx_room_type(room_type_id),
 INDEX idx_room_status(status)
) ENGINE=InnoDB;

CREATE TABLE Staff (
 staff_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 first_name VARCHAR(60) NOT NULL,
 last_name VARCHAR(60) NOT NULL,
 role ENUM('Receptionist','Manager','Admin') NOT NULL,
 email VARCHAR(150) NOT NULL UNIQUE,
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
) ENGINE=InnoDB;

CREATE TABLE Booking (
 booking_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 guest_id INT UNSIGNED NOT NULL,
 room_id INT UNSIGNED NOT NULL,
 staff_id INT UNSIGNED,
 check_in DATE NOT NULL,
 check_out DATE NOT NULL,
 guests_count TINYINT UNSIGNED NOT NULL,
 status ENUM('Pending','Confirmed','CheckedIn','Completed','Cancelled') NOT NULL DEFAULT 'Pending',
 created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
 CHECK (check_out > check_in),
 CHECK (guests_count > 0),
 FOREIGN KEY (guest_id) REFERENCES Guest(guest_id)
   ON UPDATE CASCADE ON DELETE RESTRICT,
 FOREIGN KEY (room_id) REFERENCES Room(room_id)
   ON UPDATE CASCADE ON DELETE RESTRICT,
 FOREIGN KEY (staff_id) REFERENCES Staff(staff_id)
   ON UPDATE CASCADE ON DELETE SET NULL,
 INDEX idx_booking_guest(guest_id),
 INDEX idx_booking_room_dates(room_id,check_in,check_out),
 INDEX idx_booking_staff(staff_id),
 INDEX idx_booking_status(status)
) ENGINE=InnoDB;

CREATE TABLE Payment (
 payment_id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 booking_id INT UNSIGNED NOT NULL,
 amount DECIMAL(10,2) NOT NULL,
 payment_method ENUM('Cash','Card','BankTransfer','EWallet') NOT NULL,
 payment_status ENUM('Pending','Paid','Refunded','Failed') NOT NULL DEFAULT 'Pending',
 payment_date DATETIME,
 CHECK (amount >= 0),
 FOREIGN KEY (booking_id) REFERENCES Booking(booking_id)
   ON UPDATE CASCADE ON DELETE CASCADE,
 INDEX idx_payment_booking(booking_id),
 INDEX idx_payment_status(payment_status)
) ENGINE=InnoDB;

-- SAMPLE DATA
INSERT INTO Guest(first_name,last_name,email,phone) VALUES
('Juan','Dela Cruz','juan@example.com','09171234567'),
('Maria','Santos','maria@example.com','09181234567'),
('Alex','Reyes','alex@example.com','09191234567');

INSERT INTO Room_Type(type_name,description,base_price,max_guests) VALUES
('Single','Single bed room',1800.00,1),
('Double','Two-person room',2800.00,2),
('Deluxe','Upgraded room',4200.00,3),
('Suite','Premium suite',6500.00,4);

INSERT INTO Room(room_type_id,room_number,floor_number,status) VALUES
(1,'101',1,'Available'),(1,'102',1,'Available'),
(2,'201',2,'Available'),(2,'202',2,'Available'),
(3,'301',3,'Available'),(4,'401',4,'Available');

INSERT INTO Staff(first_name,last_name,role,email) VALUES
('Anna','Garcia','Receptionist','anna@hotel.com'),
('Mark','Lopez','Manager','mark@hotel.com'),
('Lisa','Cruz','Admin','lisa@hotel.com');

INSERT INTO Booking(guest_id,room_id,staff_id,check_in,check_out,guests_count,status) VALUES
(1,1,1,'2026-09-10','2026-09-12',1,'Confirmed'),
(2,3,1,'2026-09-15','2026-09-18',2,'Pending');

INSERT INTO Payment(booking_id,amount,payment_method,payment_status,payment_date) VALUES
(1,3600.00,'Card','Paid','2026-08-09 18:30:00');

-- BOOKING DETAILS VIEW
CREATE VIEW Booking_Details AS
SELECT b.booking_id,CONCAT(g.first_name,' ',g.last_name) AS guest_name,
g.email,r.room_number,rt.type_name AS room_type,rt.base_price,
b.check_in,b.check_out,DATEDIFF(b.check_out,b.check_in) AS nights,
b.guests_count,b.status,CONCAT(s.first_name,' ',s.last_name) AS processed_by
FROM Booking b JOIN Guest g ON b.guest_id=g.guest_id
JOIN Room r ON b.room_id=r.room_id
JOIN Room_Type rt ON r.room_type_id=rt.room_type_id
LEFT JOIN Staff s ON b.staff_id=s.staff_id;

-- FIND AVAILABLE ROOMS FOR A DATE RANGE
SELECT r.room_id,r.room_number,rt.type_name,rt.base_price,rt.max_guests
FROM Room r JOIN Room_Type rt ON r.room_type_id=rt.room_type_id
WHERE r.status='Available'
AND NOT EXISTS (
 SELECT 1 FROM Booking b
 WHERE b.room_id=r.room_id
 AND b.status IN ('Pending','Confirmed','CheckedIn')
 AND b.check_in<'2026-10-10'
 AND b.check_out>'2026-10-08'
);

-- FIND CONFLICTING BOOKINGS FOR ONE ROOM
SELECT booking_id,room_id,check_in,check_out,status
FROM Booking
WHERE room_id=1
AND status IN ('Pending','Confirmed','CheckedIn')
AND check_in<'2026-10-10'
AND check_out>'2026-10-08';

-- BOOKING REPORT
SELECT * FROM Booking_Details ORDER BY check_in;

-- PAYMENT REPORT
SELECT p.payment_id,p.booking_id,
CONCAT(g.first_name,' ',g.last_name) AS guest_name,
p.amount,p.payment_method,p.payment_status,p.payment_date
FROM Payment p JOIN Booking b ON p.booking_id=b.booking_id
JOIN Guest g ON b.guest_id=g.guest_id
ORDER BY p.payment_date DESC;

-- TOTAL PAID BY GUEST
SELECT g.guest_id,CONCAT(g.first_name,' ',g.last_name) AS guest_name,
COALESCE(SUM(CASE WHEN p.payment_status='Paid' THEN p.amount ELSE 0 END),0) AS total_paid
FROM Guest g LEFT JOIN Booking b ON g.guest_id=b.guest_id
LEFT JOIN Payment p ON b.booking_id=p.booking_id
GROUP BY g.guest_id,g.first_name,g.last_name
ORDER BY total_paid DESC;

-- UPDATE EXAMPLES
UPDATE Booking SET status='Confirmed' WHERE booking_id=2;
UPDATE Payment SET payment_status='Paid',payment_date=CURRENT_TIMESTAMP WHERE payment_id=1;

-- STRUCTURE CHECK
SHOW TABLES;
DESCRIBE Guest;
DESCRIBE Room_Type;
DESCRIBE Room;
DESCRIBE Staff;
DESCRIBE Booking;
DESCRIBE Payment;
`;document.getElementById('sqlbox').textContent=sql;function copySQL(){navigator.clipboard.writeText(sql).then(()=>alert('SQL copied!'))}