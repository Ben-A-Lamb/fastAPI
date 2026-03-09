import React from 'react';
import '../css/Navbar.css';

function Navbar() {
    return (
        <nav className="navbar">
            <div className="navbar-container">
                <h1>crAPI</h1>
                <ul className="navbar-menu">
                    <li className="navbar-item">
                        <a href="#profile-1" className="navbar-link">Profile</a>
                    </li>
                    <li className="navbar-item">
                        <a href="#posts" className="navbar-link">Posts</a>
                    </li>
                    <li className="navbar-item">
                        <a href="#new-post" className="navbar-link">New Post</a>
                    </li>
                    <li className="navbar-item">
                        <a href="#new-message" className="navbar-link">New Message</a>
                    </li>
                    <li className="navbar-item">
                        <a href="#messages" className="navbar-link">Messages</a>
                    </li>
                </ul>
            </div>
        </nav>
    );
}

export default Navbar;