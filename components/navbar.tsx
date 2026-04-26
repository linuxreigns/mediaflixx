"use client";

import React from "react"

import { useState, useEffect } from "react";
import Link from "next/link";
import { useRouter, usePathname } from "next/navigation";
import { Search, Bell, ChevronDown, User } from "lucide-react";
import { cn } from "@/lib/utils";
import { useProfile } from "@/lib/profile-context";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";

const navLinks = [
  { href: "/browse", label: "Home" },
  { href: "/browse", label: "TV Shows" },
  { href: "/browse", label: "Movies" },
  { href: "/browse", label: "New & Popular" },
  { href: "/browse", label: "My List" },
];

export function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();
  const pathname = usePathname();
  const { currentProfile, setCurrentProfile, profiles } = useProfile();

  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 10);
    };
    window.addEventListener("scroll", handleScroll);
    return () => window.removeEventListener("scroll", handleScroll);
  }, []);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/browse?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchOpen(false);
    }
  };

  const handleSwitchProfile = () => {
    setCurrentProfile(null);
    router.push("/profiles");
  };

  return (
    <header
      className={cn(
        "fixed top-0 left-0 right-0 z-50 transition-colors duration-300",
        isScrolled ? "bg-background/95 backdrop-blur-sm" : "bg-gradient-to-b from-background/80 to-transparent"
      )}
    >
      <nav className="flex items-center justify-between px-4 md:px-12 py-3">
        <div className="flex items-center gap-8">
          <Link href="/browse" className="flex items-center">
            <span className="text-2xl md:text-3xl font-bold text-primary">MediaFlix</span>
          </Link>

          <ul className="hidden md:flex items-center gap-5">
            {navLinks.map((link) => (
              <li key={`${link.href}-${link.label}`}>
                <Link
                  href={link.href}
                  className={cn(
                    "text-sm transition-colors hover:text-foreground",
                    pathname === link.href ? "text-foreground font-medium" : "text-muted-foreground"
                  )}
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>

          <DropdownMenu>
            <DropdownMenuTrigger asChild className="md:hidden">
              <Button variant="ghost" size="sm" className="text-foreground">
                Browse <ChevronDown className="ml-1 w-4 h-4" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="bg-card border-border">
              {navLinks.map((link) => (
                <DropdownMenuItem key={`${link.href}-${link.label}`} asChild>
                  <Link href={link.href}>{link.label}</Link>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <div className="flex items-center gap-4">
          <div className="relative">
            {searchOpen ? (
              <form onSubmit={handleSearch} className="flex items-center">
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Titles, people, genres"
                  className="w-48 md:w-64 px-4 py-1.5 pl-10 bg-background/80 border border-border rounded text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary"
                  autoFocus
                  onBlur={() => !searchQuery && setSearchOpen(false)}
                />
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              </form>
            ) : (
              <button
                onClick={() => setSearchOpen(true)}
                className="p-2 hover:bg-secondary/50 rounded transition-colors"
                aria-label="Search"
              >
                <Search className="w-5 h-5 text-foreground" />
              </button>
            )}
          </div>

          <button className="p-2 hover:bg-secondary/50 rounded transition-colors hidden md:block" aria-label="Notifications">
            <Bell className="w-5 h-5 text-foreground" />
          </button>

          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="flex items-center gap-2 hover:opacity-80 transition-opacity">
                <div className="w-8 h-8 rounded bg-gradient-to-br from-primary to-accent flex items-center justify-center">
                  <User className="w-5 h-5 text-primary-foreground" />
                </div>
                <ChevronDown className="w-4 h-4 text-foreground hidden md:block" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-56 bg-card border-border">
              {profiles.map((profile) => (
                <DropdownMenuItem
                  key={profile.id}
                  onClick={() => {
                    if (profile.id !== currentProfile?.id) {
                      setCurrentProfile(profile);
                    }
                  }}
                  className={cn(profile.id === currentProfile?.id && "bg-secondary")}
                >
                  <div className="w-6 h-6 rounded bg-gradient-to-br from-primary to-accent flex items-center justify-center mr-2">
                    <User className="w-4 h-4 text-primary-foreground" />
                  </div>
                  {profile.name}
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem onClick={() => router.push("/profiles")}>
                Manage Profiles
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/profiles")}>
                Account
              </DropdownMenuItem>
              <DropdownMenuItem onClick={() => router.push("/profiles")}>
                Settings
              </DropdownMenuItem>
              <DropdownMenuSeparator className="bg-border" />
              <DropdownMenuItem onClick={handleSwitchProfile}>
                Sign out of MediaFlix
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </nav>
    </header>
  );
}
